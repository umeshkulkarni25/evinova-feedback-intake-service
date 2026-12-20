import { Inject, Injectable } from '@nestjs/common';
import { FeedbackRecord } from '@feedback/contract';
import { FEEDBACK_EXTRACTOR, FeedbackExtractor } from './extractor';
import { FEEDBACK_REPOSITORY, FeedbackRepository } from './repository';

@Injectable()
export class FeedbackService {
  constructor(
    @Inject(FEEDBACK_EXTRACTOR) private readonly extractor: FeedbackExtractor,
    @Inject(FEEDBACK_REPOSITORY) private readonly repository: FeedbackRepository,
  ) {}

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
