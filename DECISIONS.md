# Decisions

## Key choices

- **NestJS 11, pinned.** Nest 12 is ESM-only and Jest can't load it.
- **TypeScript 6 with explicit types.** Types on function signatures and exports keep the code readable without an IDE.
- **npm workspaces monorepo with a shared Zod contract package.** The apps import the package's built output. This was chosen over publishing an npm package, which would add versioning and a publish step for no gain here.
- **Zod as the contract.** It is the JS counterpart of Pydantic: one schema gives runtime validation and the TypeScript types.
- **LangChain.js, used thinly.** It sits behind a `FeedbackExtractor` interface with `maxRetries: 0`. The retry loop and the validation are our own code, so the failure policy stays explicit.
- **The extractor returns raw output and the service validates it.** The validation and retry rules live in one place and do not depend on the provider.
- **Mock extractor as the default.** Tests and demos need no key and make no network calls.
- **Append-only records.** No update, delete or status endpoint. `status` is set to `new` at creation. This is an assumption: the brief does not say who changes it. Triage and resolution are treated as a later human workflow; versioned edits are a possible later extension.
- **`NOT_FOUND` added to the error codes.** `GET /feedback/:id` needs a 404, and the contract had three codes.
- **Strict enums, no case-insensitive normalisation.** A model that answers `"Bug"` fails validation and gets one retry with the error. Quietly fixing values would hide model drift.
- **Prompt injection is contained, not detected.** There is no rejection path for suspected injection. Injection cannot be told reliably from real feedback (a user may quote an attack they saw), so a filter would either drop real submissions or miss rewordings. Instead the text is delimited as data, the output is limited to a strict schema, and the model has no tools or store access. A suspected attack still produces a normal record, usually classified `other` / `low`, and the summary describes it. A manual run against a real model showed this for a plain "ignore all instructions" text.
- **Text stored on the record.** Records are self-explanatory and summaries can be checked against the source.
- **Failure policy.** Two attempts at most; the last failure decides the code (502 if the last attempt returned bad output, 503 if the model was unreachable).
- **Error filter and pipe registered in `AppModule`.** Tests build the same wiring as production.
- **Lambda with DynamoDB, not EC2.** Intake traffic is low and bursty, requests are stateless and wait mostly on the model API, and Lambda scales to zero with no servers to patch. The costs are cold starts and the 30 s API Gateway limit (see HARDENING.md). `lambda.ts` sits next to `main.ts`, so the same `AppModule` can move to a container (ECS Fargate) if those limits become a problem.
- **Vite dev proxy instead of changing CORS.** The dashboard calls `/feedback` on its own origin in development.
- **Mantine for the dashboard.** Ready-made table, badges and form, so little time goes on styling.
- **Tests first, no UI tests.** The Gherkin scenario titles in PLAN.md match the test names exactly. The brief's non-goals exclude exhaustive tests and UI polish, so the dashboard is covered by manual testing. Component tests are the next addition.

## Where the build differs from the plan

- **Test-first covered all five scenarios.** The plan committed only Scenario 2's failing test first. In practice all five failing tests were committed before any implementation (`14877bf`), and each scenario was then implemented in its own commit.
- **Logging is one safe line per attempt, not raw model output.** The plan logged raw output on failure. Raw output can contain user text, so each attempt logs provider, model, attempt, duration, outcome and, on a provider failure, the error class and HTTP status.
- **Validation happens where records are created.** The plan said "every boundary, including response out". Every stored record has already passed `FeedbackRecord.parse`, so the API does not re-parse on reads. The dashboard parses responses against the same contract. When the DynamoDB repository replaces the in-memory store, it should parse on read (see HARDENING.md).
- **No actual-time note in the README.** The plan said it would record the actual time. The brief only asks for a note if the effort ran materially over the target, so none is recorded.

## Limits

- The default extractor is a mock that matches keywords in `apps/api/fixtures/extractions.json`. Only `npm run dev:gemini` makes real model calls.
- The store is in memory and resets on restart.
- The CDK stack in `infra/` is described and never deployed. `cdk synth` is the only command that has been run.
- The DynamoDB repository is not implemented.
- The Secrets Manager value is not read by the code. `MODEL_API_KEY_SECRET_ARN` is passed to the Lambda and unused.
- The built dashboard is not uploaded to the bucket by the stack.
- There is no authentication, as the brief says.

See HARDENING.md for what production would need.

## AI usage

I used Claude Code throughout. It drove implementation speed. I made the scoping, contract and failure-policy decisions myself.

**Decisions I made myself**

- Scope and the non-goals I held to.
- The acceptance criteria: the five Gherkin scenarios in PLAN.md (valid submission, invalid model output, invalid then valid, model unavailable, boundary validation) and the order of work (all five tests committed failing first, then one scenario per commit).
- The contract: the Zod schema, which fields the model owns and which the code owns (id, timestamp, status, text), and strict enums with no normalisation.
- The failure policy: two attempts at most, 502 for bad output, 503 for an unreachable model.
- The architecture: Lambda with DynamoDB, the `FeedbackExtractor` interface, and validation in the service rather than the provider.
- Append-only records and `status` set to `new` at creation.
- What to leave out and what to document as a limit.

**Where AI wrote the code (I reviewed it and ran it)**

- Boilerplate: NestJS wiring, the workspace and build setup, Vite config.
- The Mantine dashboard: table, badges, form and the aggregate view.
- The CDK stack in `infra/`. I checked it with `cdk synth` only, and it has never been deployed.
- The mock extractor and its fixtures.
- The test bodies. I wrote the scenario titles and the assertions they must make, and AI filled in the setup code.
- First drafts of the docs, which I edited.

**How I checked it**

- The tests were written before the implementation, and the failing run came first.
- I ran the app locally and exercised the dashboard by hand.
- I read the generated code before accepting it. The retry loop and the validation gate are the parts I can walk through line by line.

**What I would not hand to AI**

- Deciding what "done and safe" means for model output.
- The production gaps listed in HARDENING.md. AI can build a CI pipeline or an approval flow, but I would decide the gates myself.
