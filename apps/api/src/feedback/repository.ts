import { FeedbackRecord } from '@feedback/contract';

// Append-only: create, get, list. No update, no delete.
export interface FeedbackRepository {
  create(record: FeedbackRecord): FeedbackRecord;
  get(id: string): FeedbackRecord | undefined;
  list(): FeedbackRecord[];
}

export const FEEDBACK_REPOSITORY = Symbol('FEEDBACK_REPOSITORY');

export class InMemoryFeedbackRepository implements FeedbackRepository {
  create(_record: FeedbackRecord): FeedbackRecord {
    throw new Error('not implemented');
  }
  get(_id: string): FeedbackRecord | undefined {
    throw new Error('not implemented');
  }
  list(): FeedbackRecord[] {
    throw new Error('not implemented');
  }
}
