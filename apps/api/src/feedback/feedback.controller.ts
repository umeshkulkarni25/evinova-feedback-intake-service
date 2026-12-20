import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { FeedbackService } from './feedback.service';

@Controller('feedback')
export class FeedbackController {
  constructor(private readonly service: FeedbackService) {}

  @Post()
  submit(@Body() _body: unknown) {
    throw new Error('not implemented');
  }

  @Get()
  list() {
    throw new Error('not implemented');
  }

  @Get(':id')
  get(@Param('id') _id: string) {
    throw new Error('not implemented');
  }
}
