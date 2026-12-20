import { Module } from '@nestjs/common';
import { FeedbackController } from './feedback/feedback.controller';
import { FeedbackService } from './feedback/feedback.service';
import { FEEDBACK_EXTRACTOR, MockExtractor } from './feedback/extractor';
import { FEEDBACK_REPOSITORY, InMemoryFeedbackRepository } from './feedback/repository';

@Module({
  controllers: [FeedbackController],
  providers: [
    FeedbackService,
    { provide: FEEDBACK_EXTRACTOR, useClass: MockExtractor },
    { provide: FEEDBACK_REPOSITORY, useClass: InMemoryFeedbackRepository },
  ],
})
export class AppModule {}
