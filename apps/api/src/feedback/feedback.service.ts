import { Inject, Injectable, Logger } from '@nestjs/common';
import { ulid } from 'ulid';
import { ExtractedFields, FeedbackRecord } from '@feedback/contract';
import { FEEDBACK_EXTRACTOR, FeedbackExtractor } from './extractor';
import { FEEDBACK_REPOSITORY, FeedbackRepository } from './repository';
import { ExtractionInvalidError, RecordNotFoundError } from './errors';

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
        // Code owns id, timestamp, status and text; the model only supplied the extracted fields.
        const record = FeedbackRecord.parse({
          ...parsed.data,
          id: `fb_${ulid()}`,
          submittedAt: new Date().toISOString(),
          status: 'new',
          text,
        });
        return this.repository.create(record);
      }
      // Raw output stays in the server log; it is never returned to the caller.
      this.logger.warn(`Attempt ${attempt}: invalid model output ${JSON.stringify(raw)}`);
      validationError = parsed.error.message;
    }
    throw new ExtractionInvalidError();
  }
  get(id: string): FeedbackRecord {
    const record = this.repository.get(id);
    if (!record) throw new RecordNotFoundError();
    return record;
  }
  list(): FeedbackRecord[] {
    return this.repository.list();
  }
}
