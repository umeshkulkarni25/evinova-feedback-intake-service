import { Inject, Injectable, Logger } from '@nestjs/common';
import { ulid } from 'ulid';
import { ExtractedFields, FeedbackRecord } from '@feedback/contract';
import { ExtractorUnavailableError, FEEDBACK_EXTRACTOR, FeedbackExtractor } from './extractor';
import { FEEDBACK_REPOSITORY, FeedbackRepository } from './repository';
import { ExtractionInvalidError, ExtractionUnavailableError, RecordNotFoundError } from './errors';

const MAX_ATTEMPTS = 2;

@Injectable()
export class FeedbackService {
  private readonly logger = new Logger(FeedbackService.name);

  constructor(
    @Inject(FEEDBACK_EXTRACTOR) private readonly extractor: FeedbackExtractor,
    @Inject(FEEDBACK_REPOSITORY) private readonly repository: FeedbackRepository,
  ) {}

  // One line per attempt. Never the user's text, the prompt, the raw output or a key.
  // `reason` is the extractor's safe failure description (error class and HTTP status).
  private logAttempt(
    attempt: number,
    startedAt: number,
    outcome: 'ok' | 'invalid' | 'unavailable',
    reason?: string,
  ): void {
    const { provider = 'unknown', model = 'unknown' } = this.extractor;
    this.logger.log(
      `extract provider=${provider} model=${model} attempt=${attempt} durationMs=${Date.now() - startedAt} outcome=${outcome}` +
        (reason ? ` reason="${reason}"` : ''),
    );
  }

  async submit(text: string): Promise<FeedbackRecord> {
    let validationError: string | undefined;
    let lastFailure: 'invalid' | 'unavailable' = 'invalid';
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const startedAt = Date.now();
      let raw: unknown;
      try {
        raw = await this.extractor.extract(text, validationError);
      } catch (error) {
        if (!(error instanceof ExtractorUnavailableError)) throw error;
        this.logAttempt(attempt, startedAt, 'unavailable', error.message);
        lastFailure = 'unavailable';
        continue;
      }
      const parsed = ExtractedFields.safeParse(raw);
      this.logAttempt(attempt, startedAt, parsed.success ? 'ok' : 'invalid');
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
      validationError = parsed.error.message;
      lastFailure = 'invalid';
    }
    // The last failure decides the error code.
    throw lastFailure === 'unavailable' ? new ExtractionUnavailableError() : new ExtractionInvalidError();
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
