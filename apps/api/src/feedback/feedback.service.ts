import { Inject, Injectable, Logger } from '@nestjs/common';
import { ExtractedFields, FeedbackRecord } from '@feedback/contract';
import { FEEDBACK_EXTRACTOR, FeedbackExtractor } from './extractor';
import { FEEDBACK_REPOSITORY, FeedbackRepository } from './repository';
import { ExtractionInvalidError } from './errors';

const MAX_ATTEMPTS = 2;

@Injectable()
export class FeedbackService {
  private readonly logger = new Logger(FeedbackService.name);

  constructor(
    @Inject(FEEDBACK_EXTRACTOR) private readonly extractor: FeedbackExtractor,
    @Inject(FEEDBACK_REPOSITORY) private readonly repository: FeedbackRepository,
  ) {}

  async submit(text: string): Promise<FeedbackRecord> {
    let validationError: string | undefined;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const raw = await this.extractor.extract(text, validationError);
      const parsed = ExtractedFields.safeParse(raw);
      if (parsed.success) {
        throw new Error('not implemented'); // building and storing the record: Scenarios 1 and 3
      }
      // Raw output stays in the server log; it is never returned to the caller.
      this.logger.warn(`Attempt ${attempt}: invalid model output ${JSON.stringify(raw)}`);
      validationError = parsed.error.message;
    }
    throw new ExtractionInvalidError();
  }
  get(id: string): FeedbackRecord | undefined {
    return this.repository.get(id);
  }
  list(): FeedbackRecord[] {
    return this.repository.list();
  }
}
