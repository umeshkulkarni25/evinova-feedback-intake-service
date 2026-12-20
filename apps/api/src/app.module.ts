import { Module } from '@nestjs/common';
import { FeedbackController } from './feedback/feedback.controller';
import { FeedbackService } from './feedback/feedback.service';

@Module({
  controllers: [FeedbackController],
  providers: [FeedbackService],
})
export class AppModule {}
