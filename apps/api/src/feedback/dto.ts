import { SubmitFeedbackRequest } from '@feedback/contract';

// Nest passes a class to pipes; its static schema tells the global pipe what to validate against.
export class SubmitFeedbackDto {
  static schema = SubmitFeedbackRequest;
  text!: string;
}
