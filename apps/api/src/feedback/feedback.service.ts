import { Injectable } from '@nestjs/common';
import { FeedbackRecord } from '@feedback/contract';

@Injectable()
export class FeedbackService {
  submit(_text: string): Promise<FeedbackRecord> {
    throw new Error('not implemented');
  }
  get(_id: string): FeedbackRecord | undefined {
    throw new Error('not implemented');
  }
  list(): FeedbackRecord[] {
    throw new Error('not implemented');
  }
}
