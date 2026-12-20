import { ExtractedFields } from '@feedback/contract';

// Anything that can turn feedback text into the model-owned fields.
export interface FeedbackExtractor {
  extract(text: string): Promise<ExtractedFields>;
}

export class MockExtractor implements FeedbackExtractor {
  async extract(_text: string): Promise<ExtractedFields> {
    throw new Error('not implemented');
  }
}
