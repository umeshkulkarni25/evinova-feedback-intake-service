import { Module } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { FeedbackController } from './feedback/feedback.controller';
import { FeedbackService } from './feedback/feedback.service';
import { FEEDBACK_EXTRACTOR } from './feedback/extractor';
import { createExtractor } from './feedback/extractor.factory';
import { FEEDBACK_REPOSITORY, InMemoryFeedbackRepository } from './feedback/repository';
import { ApiErrorFilter } from './api-error.filter';
import { ZodPipe } from './zod.pipe';

@Module({
  controllers: [FeedbackController],
  providers: [
    FeedbackService,
    { provide: FEEDBACK_EXTRACTOR, useFactory: () => createExtractor() },
    { provide: FEEDBACK_REPOSITORY, useClass: InMemoryFeedbackRepository },
    { provide: APP_FILTER, useClass: ApiErrorFilter },
    { provide: APP_PIPE, useClass: ZodPipe },
  ],
})
export class AppModule {}
