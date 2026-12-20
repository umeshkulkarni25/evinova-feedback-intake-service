// The model's output failed validation on every attempt.
export class ExtractionInvalidError extends Error {}

// No record exists for the requested id.
export class RecordNotFoundError extends Error {}

// The model could not be reached on every attempt.
export class ExtractionUnavailableError extends Error {}
