# PLAN.md — Feedback Intake Service

*The original plan, kept as written. See DECISIONS.md for where the build differs.*

## Goal and time budget

Build a small service: freeform feedback text in, AI-extracted structured record out, validated against a Zod contract, stored in memory, exposed via a typed API and a minimal dashboard, with the AWS infrastructure described in CDK (not deployed). Target effort is 4–5 hours; actual time is noted in the README.

## Stack

- **Repo:** one monorepo using npm workspaces: `apps/api` (NestJS), `apps/web` (Vite and React) and `packages/contract` (the Zod schemas and the types inferred from them). Both apps import the contract directly, so there is no published package, versioning or publish step.
- **API:** NestJS, because it is the target team’s stack. Request bodies validated with Zod.
- **AI:** a LangChain.js model call behind a `FeedbackExtractor` interface. The retry loop and the Zod parse are our own code, so the failure policy below stays explicit. Implementations: `mock` (default; canned responses from a local JSON file), `anthropic` and `gemini`, selected by the `LLM_PROVIDER` environment variable. Tests use in-code stubs. The README states that the default run is mocked.
- **Store:** in-memory repository, append-only: create, get, list. No update, no delete.
- **Dashboard:** React and TypeScript on Vite, with Mantine components.
- **IaC:** AWS CDK in TypeScript, described but not deployed.

## Scope

**In**

- Zod `FeedbackRecord` contract, validated at every boundary (request in, model output in, response out).
- One AI call per submission to extract the content fields.
- API: submit feedback, list records, get one record. No update or delete: records are append-only.
- In-memory store behind a small repository interface.
- Dashboard: record table plus counts by severity, category and sentiment.
- CDK stack describing the deployment (not deployed).
- Targeted tests mapped one-to-one to the scenarios below.

**Out** (the brief’s non-goals, plus further cuts)

- Auth, real deployment, persistent DB, CI, containers, observability stack, UI polish, broad test coverage.
- Updating or deleting feedback: records are append-only, so there is no update, delete or status-change endpoint. Versioned edits (a new record linked to the one it replaces) are a possible later extension, not built.

## Schema

| Field | Owner | Notes |
| --- | --- | --- |
| `id` | code | `fb_` + ULID |
| `submittedAt` | code | ISO-8601 UTC, set at receipt |
| `status` | code | always `new` at creation; never changed afterwards |
| `category` | model | `bug \| feature_request \| praise \| other` |
| `sentiment` | model | `positive \| neutral \| negative` |
| `severity` | model | `low \| medium \| high` |
| `summary` | model | one line, 1–200 chars |
| `suggestedAction` | model | 1–200 chars |
| `text` | code | Extension: the original submitted text, so records are self-explanatory and summaries can be checked against the source; trimmed, max 2000 chars |

The model’s output schema is the model-owned subset only. Unknown keys from the model are dropped, so the model can never set `id`, `status` or timestamps.

**Status assumption:** the brief does not say who sets or changes `status`. Extraction is treated as enrichment, and triage and resolution as a later human workflow, so every record is created as `new` and the enum keeps all three values. Recorded in DECISIONS.md.

## Model failure policy

Failures are split by cause, each with its own status and error code. Every submission makes at most 2 model attempts in total, whatever the cause.

| Situation | Examples | Handling | Response |
| --- | --- | --- | --- |
| Bad request | Empty or oversized text | No model call, no retry | 400 `INVALID_REQUEST` |
| Model unavailable | Timeout, rate limit, provider 5xx, network error | Retried within the 2-attempt cap | 503 `EXTRACTION_UNAVAILABLE` |
| Model output invalid | Not JSON, value outside an enum, missing or empty field, truncated output, refusal | Retried once, with the Zod error added to the prompt | 502 `EXTRACTION_INVALID` |

1. Parse every model response with Zod `safeParse`.
2. On failure, make attempt 2, adding the validation error to the prompt.
3. If attempt 2 fails too, store nothing and return the error above in a stable body: `{ "error": { "code", "message" } }`.
4. Log the raw model output server-side. Never return it to the caller.
5. Never patch bad output with default values: a made-up category is worse than a clear failure.

Considered and rejected for this exercise:

- Storing the raw text with empty AI fields: it breaks the contract and forces every consumer to handle half-records.
- Store now, retry later: the right production design (queue, dead-letter queue, a `pending` status), but out of scope. It goes in HARDENING.md as the next step.
- Asking the model why it failed: more untrusted output that the user cannot act on. The retry with the validation error already uses the useful part.

## Input validation

Request body validated with Zod: `text` is a string, trimmed, 1–2000 characters. Anything else gets HTTP 400 (INVALID\_REQUEST) before the model is called.

## Acceptance criteria (Gherkin)

```gherkin
Scenario: Valid submission produces a conforming record
  Given the AI model returns a well-formed extraction
  When a user submits "The export button crashes the app"
  Then the API responds 201 with a record
  And the record has an id, a submittedAt timestamp and status "new"
  And the record passes the FeedbackRecord schema
  And the record can be fetched by its id

Scenario: Model returns output that violates the contract
  Given the AI model returns severity "catastrophic" on every attempt
  When a user submits "The export button crashes the app"
  Then the model is called exactly 2 times
  And no record is stored
  And the API responds 502 with code EXTRACTION_INVALID
  And the invalid model output is not in the response

Scenario: Model output is invalid once, then valid
  Given the AI model returns severity "catastrophic" on the first attempt
  And a well-formed extraction on the second
  When a user submits "The export button crashes the app"
  Then the API responds 201 with a conforming record
  And the model is called exactly 2 times

Scenario: Model is unavailable
  Given the AI model call times out on every attempt
  When a user submits "The export button crashes the app"
  Then no record is stored
  And the API responds 503 with code EXTRACTION_UNAVAILABLE

Scenario: Request fails validation at the boundary
  Given any model behaviour
  When a user submits empty text
  Then the API responds 400 with code INVALID_REQUEST
  And the model is not called
```

The first two are the required behaviours. The other three cover the retry, the unavailable-model path and the request-side validation boundary; each is a few lines of test against the mock.

## Test-first note

Scenario 2 is written test-first: the failing test is committed before the extraction and validation code that satisfies it. Tests are named after their scenario.

## Risks

- **Model nondeterminism and cost:** the AI provider sits behind an interface with a real and a mock implementation; tests use the mock.
- **Invalid or missing model output:** handled by the policy above.
- **Prompt injection via feedback text:** the model output is validated and can only fill the content fields, so injected text cannot set code-owned fields.
- **Scope creep:** the non-goals list is the guard; anything extra goes in DECISIONS.md under “with more time”.
- **Live extension in the interview:** keep the code small enough that I can explain every line.

## Execution order

1. Plan: commit `PLAN.md`.
2. Scaffold: the monorepo (`apps/api`, `apps/web`, `packages/contract`), the test runner, and stubs that throw “not implemented”, so the first tests fail for the right reason. `npm run dev` works from the root.
3. Write the failing tests for all five scenarios and commit them red, on purpose.
4. Implement one scenario per commit, starting with Scenario 2.
5. API surface, then dashboard, then CDK.
6. Harden: review error paths, tighten limits, write HARDENING.md and DECISIONS.md, README, clean-clone run-through.
