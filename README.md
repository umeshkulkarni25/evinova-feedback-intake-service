# Feedback intake service

Takes freeform feedback text, extracts a structured record (category, sentiment, severity, summary, suggested action) with an LLM, validates it against a Zod contract and stores it in memory.
A NestJS API exposes it, a React dashboard shows the records, and a CDK stack describes the AWS deployment (not deployed).

Time spent: about 5 to 5.5 hours.

## Prerequisites

- Node.js 24 (`nvm use` selects it from `.nvmrc`) and npm.
- For `npm run dev:gemini` only: a Google API key. `npm run dev` needs no key.

## Run

```bash
npm install
npm run dev
```

`npm run dev` builds the contract package, then starts the API and the dashboard with the mock extractor. No key is needed.

- API: http://localhost:3000 (default, set by `API_PORT`)
- Dashboard: http://localhost:5173 (default, set by `WEB_PORT`; the dev server proxies `/feedback` to the API)

### Ports

Each app has a default port, and you can change either one with an environment variable:

| Variable | Used by | Default |
| --- | --- | --- |
| `API_PORT` | The API (`app.listen`) and the dashboard's `/feedback` proxy target | 3000 |
| `WEB_PORT` | The Vite dev server | 5173 |

How it works:

- Set them in the repo-root `.env` (see `.env.example`) or in the shell, for example `API_PORT=4000 npm run dev`. A variable set in the shell wins over `.env`.
- The API reads `API_PORT` in `apps/api/src/main.ts`. `apps/web/vite.config.ts` reads the same root `.env`, so the dashboard proxy follows the API's port without a second setting.
- A value that is not an integer from 1 to 65535 stops startup with an error that names the variable.
- `WEB_PORT` uses Vite's `strictPort`: if the port is taken, the dashboard fails to start rather than moving to another port. The API also fails if its port is taken.
- Only the dev setup uses ports. On AWS the API runs in Lambda, which has no port, and the built dashboard is static.
- The port variables are read in Node only (the API, and the Vite config). They are not exposed to the browser code, which calls the relative path `/feedback`.

### With a real model (Gemini)

```bash
cp .env.example .env
# edit .env and set GOOGLE_API_KEY
npm run dev:gemini
```

`.env` lives at the repo root and is gitignored. `GEMINI_MODEL` is optional (default `gemini-3.5-flash-lite`). `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` are in `.env.example` too; the Anthropic extractor exists in code (`LLM_PROVIDER=anthropic`) but no npm script starts it.

### Tests

```bash
npm test
```

Builds the contract, then runs the Jest suite in `apps/api` (six tests: one per scenario in PLAN.md, plus one for safe failure logging). There are no UI tests.

## API

Base URL `http://localhost:3000` (or your `API_PORT`). All bodies are JSON. The examples below use the default port; swap in yours if you changed it.

### POST /feedback

`text` is trimmed and must be 1 to 2000 characters.

```bash
curl -s -X POST http://localhost:3000/feedback \
  -H 'content-type: application/json' \
  -d '{"text":"The app crashes when I upload a photo"}'
```

Returns the stored record. With the mock extractor, the keyword "crash" gives:

```json
{
  "category": "bug",
  "sentiment": "negative",
  "severity": "high",
  "summary": "User reports a crash or bug",
  "suggestedAction": "Reproduce the problem and open a bug ticket",
  "id": "fb_<26-char ULID>",
  "submittedAt": "<ISO-8601 UTC>",
  "status": "new",
  "text": "The app crashes when I upload a photo"
}
```

### GET /feedback

```bash
curl -s http://localhost:3000/feedback
```

Returns an array of records.

### GET /feedback/:id

```bash
curl -s http://localhost:3000/feedback/fb_01EXAMPLE
```

Returns one record, or 404 if the id is unknown (replace the id with one returned by POST to get a hit).

### Errors

The errors listed below share one body shape, with a fixed message:

```json
{ "error": { "code": "INVALID_REQUEST", "message": "The request body is invalid. Send { \"text\": string } with 1 to 2000 characters." } }
```

| Code | HTTP | When |
| --- | --- | --- |
| `INVALID_REQUEST` | 400 | Body fails validation (for example empty `text`). The model is not called. |
| `NOT_FOUND` | 404 | `GET /feedback/:id` with an unknown id. |
| `EXTRACTION_INVALID` | 502 | The model's output failed the contract on both attempts. |
| `EXTRACTION_UNAVAILABLE` | 503 | The model could not be reached on both attempts. |

Malformed JSON (400), unknown routes (404) and unexpected errors (500) return Nest's default error body instead (see HARDENING.md).

Example that triggers 400:

```bash
curl -s -i -X POST http://localhost:3000/feedback \
  -H 'content-type: application/json' \
  -d '{"text":""}'
```

502 and 503 need a failing model, so they are covered by the tests, not by a curl example.

## Repo layout

```
apps/api/            NestJS API (src/), mock fixtures (fixtures/extractions.json), Lambda entry (src/lambda.ts)
apps/web/            Vite + React + Mantine dashboard
packages/contract/   Zod schemas and inferred types, shared by both apps (apps import its built output)
infra/               AWS CDK stack (outside the npm workspaces)
PLAN.md              Plan, schema and model failure policy
HARDENING.md         What is in place and what production would need
DECISIONS.md         Key choices, limits, and who wrote what
.env.example         Template for the root .env
```

## What is mocked or not built

- **The default extractor is a mock.** It matches keywords in `apps/api/fixtures/extractions.json` and returns a canned response. Only `npm run dev:gemini` (or `LLM_PROVIDER=anthropic` set by hand) makes real model calls.
- **The store is in memory** and resets on restart.
- **The CDK stack in `infra/` is described and never deployed.** `cdk synth` is the only command that has been run against it.
- **The DynamoDB repository is not implemented.** The stack creates the table and passes `TABLE_NAME`, but no code uses them.
- **The Secrets Manager value is not read by the code.** `MODEL_API_KEY_SECRET_ARN` is passed to the Lambda and nothing uses it.
- **The built dashboard is not uploaded to the bucket** by the stack.
- **There is no authentication,** as the brief says.
