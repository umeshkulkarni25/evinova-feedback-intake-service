# DECISIONS

- **Status is always `new` at creation.** The brief does not say who sets or changes `status`. Extraction is enrichment; triage and resolution are a later human workflow. The enum keeps all three values.
- **`NOT_FOUND` error code (404).** `GET /feedback/:id` for an unknown id returns 404 `{ error: { code: "NOT_FOUND" } }`. It needs no new Gherkin scenario, but the contract's `ErrorBody` had only three codes, so `NOT_FOUND` was added to it.
