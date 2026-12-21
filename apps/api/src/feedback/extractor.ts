import { readFileSync } from 'fs';
import { join } from 'path';
import { z } from 'zod';
import { ExtractedFields } from '@feedback/contract';

// Anything that can turn feedback text into the model-owned fields.
// It returns the model's raw output: the service validates it with Zod.
// On a retry the service passes the previous validation error to add to the prompt.
export interface FeedbackExtractor {
  // Labels for the per-attempt log line.
  readonly provider?: string;
  readonly model?: string;
  extract(text: string, validationError?: string): Promise<unknown>;
}

// Thrown by an extractor when the model cannot be reached (timeout, rate limit, 5xx, network).
// The service logs the message, so it must be safe: error class and HTTP status only, never
// the provider's message, the user's text or a key.
export class ExtractorUnavailableError extends Error {}

export const FEEDBACK_EXTRACTOR = Symbol('FEEDBACK_EXTRACTOR');

const Fixtures = z.object({
  rules: z.array(z.object({ keywords: z.array(z.string()), response: ExtractedFields })),
  default: ExtractedFields,
});

// Default extractor: canned responses from a JSON file, chosen by keyword. No network.
export class MockExtractor implements FeedbackExtractor {
  readonly provider = 'mock';
  readonly model = 'fixtures';
  private readonly fixtures = Fixtures.parse(
    JSON.parse(readFileSync(join(__dirname, '../../fixtures/extractions.json'), 'utf8')),
  );

  async extract(text: string, _validationError?: string): Promise<unknown> {
    const lower = text.toLowerCase();
    const rule = this.fixtures.rules.find((r) => r.keywords.some((k) => lower.includes(k.toLowerCase())));
    return rule ? rule.response : this.fixtures.default;
  }
}
