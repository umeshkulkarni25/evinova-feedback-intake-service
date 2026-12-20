import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { Response } from 'express';
import { ZodError } from 'zod';
import { ErrorBody } from '@feedback/contract';
import { ExtractionInvalidError, ExtractionUnavailableError, RecordNotFoundError } from './feedback/errors';

// Domain error -> HTTP status, error code and a fixed message (never user or model text).
const MAPPINGS = [
  { error: ZodError, status: 400, code: 'INVALID_REQUEST', message: 'The request body is invalid. Send { "text": string } with 1 to 2000 characters.' },
  { error: RecordNotFoundError, status: 404, code: 'NOT_FOUND', message: 'No feedback record with that id.' },
  { error: ExtractionUnavailableError, status: 503, code: 'EXTRACTION_UNAVAILABLE', message: 'The model is unavailable. Try again later.' },
  { error: ExtractionInvalidError, status: 502, code: 'EXTRACTION_INVALID', message: 'The model returned output that did not match the expected format.' },
] as const;

// Maps domain errors to the stable { error: { code, message } } body.
@Catch(...MAPPINGS.map((m) => m.error))
export class ApiErrorFilter implements ExceptionFilter {
  catch(error: Error, host: ArgumentsHost) {
    const { status, code, message } = MAPPINGS.find((m) => error instanceof m.error)!;
    const body: ErrorBody = { error: { code, message } };
    host.switchToHttp().getResponse<Response>().status(status).json(body);
  }
}
