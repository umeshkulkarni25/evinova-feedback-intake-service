// The model's output failed validation on every attempt.
export class ExtractionInvalidError extends Error {}

// No record exists for the requested id.
export class RecordNotFoundError extends Error {}
