import { FeedbackRecord } from '@feedback/contract';

// Append-only: create, get, list. No update, no delete.
export interface FeedbackRepository {
  create(record: FeedbackRecord): FeedbackRecord;
  get(id: string): FeedbackRecord | undefined;
  list(): FeedbackRecord[];
}

export const FEEDBACK_REPOSITORY = Symbol('FEEDBACK_REPOSITORY');

export class InMemoryFeedbackRepository implements FeedbackRepository {
  private readonly records: FeedbackRecord[] = [];

  create(record: FeedbackRecord): FeedbackRecord {
    this.records.push(record);
    return record;
  }
  get(id: string): FeedbackRecord | undefined {
    return this.records.find((r) => r.id === id);
  }
  list(): FeedbackRecord[] {
    return [...this.records];
  }
}
