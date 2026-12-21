import { z } from 'zod';

export const Category = z.enum(['bug', 'feature_request', 'praise', 'other']);
export const Sentiment = z.enum(['positive', 'neutral', 'negative']);
export const Severity = z.enum(['low', 'medium', 'high']);
export const Status = z.enum(['new', 'triaged', 'resolved']);

const singleLine = (s: string) => !/[\r\n]/.test(s);

// What the caller sends.
export const SubmitFeedbackRequest = z.object({
  text: z.string().trim().min(1).max(2000),
});

// What the model may fill in. Unknown keys are dropped (zod's default for objects).
// Strings are trimmed before the length checks, so whitespace-only values are rejected.
export const ExtractedFields = z.object({
  category: Category,
  sentiment: Sentiment,
  severity: Severity,
  summary: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine(singleLine, 'summary must be a single line'),
  suggestedAction: z.string().trim().min(1).max(200),
});

// The stored record: model fields plus the code-owned fields.
export const FeedbackRecord = ExtractedFields.extend({
  id: z.string().regex(/^fb_[0-9A-HJKMNP-TV-Z]{26}$/),
  submittedAt: z.string().datetime(),
  status: Status,
  text: z.string().trim().min(1).max(2000),
});

// Response shape for the list endpoint. The API does not re-parse on the way out (stored records were validated on creation); the dashboard uses this schema to validate what it receives.
export const FeedbackRecordList = z.array(FeedbackRecord);

export const ErrorBody = z.object({
  error: z.object({
    code: z.enum(['INVALID_REQUEST', 'NOT_FOUND', 'EXTRACTION_UNAVAILABLE', 'EXTRACTION_INVALID']),
    message: z.string(),
  }),
});

export type SubmitFeedbackRequest = z.infer<typeof SubmitFeedbackRequest>;
export type ExtractedFields = z.infer<typeof ExtractedFields>;
export type FeedbackRecord = z.infer<typeof FeedbackRecord>;
export type FeedbackRecordList = z.infer<typeof FeedbackRecordList>;
export type ErrorBody = z.infer<typeof ErrorBody>;