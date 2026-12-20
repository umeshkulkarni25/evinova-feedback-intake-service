// Anything that can turn feedback text into the model-owned fields.
// It returns the model's raw output: the service validates it with Zod.
// On a retry the service passes the previous validation error to add to the prompt.
export interface FeedbackExtractor {
  extract(text: string, validationError?: string): Promise<unknown>;
}

// Thrown by an extractor when the model cannot be reached (timeout, rate limit, 5xx, network).
export class ExtractorUnavailableError extends Error {}

export const FEEDBACK_EXTRACTOR = Symbol('FEEDBACK_EXTRACTOR');

export class MockExtractor implements FeedbackExtractor {
  async extract(_text: string, _validationError?: string): Promise<unknown> {
    throw new Error('not implemented');
  }
}
