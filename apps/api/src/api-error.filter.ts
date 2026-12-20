import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { Response } from 'express';
import { ErrorBody } from '@feedback/contract';
import { ExtractionInvalidError, RecordNotFoundError } from './feedback/errors';

// Maps domain errors to the stable { error: { code, message } } body.
@Catch(ExtractionInvalidError, RecordNotFoundError)
export class ApiErrorFilter implements ExceptionFilter {
  catch(error: Error, host: ArgumentsHost) {
    const notFound = error instanceof RecordNotFoundError;
    const status = notFound ? 404 : 502;
    const body: ErrorBody = notFound
      ? { error: { code: 'NOT_FOUND', message: 'No feedback record with that id.' } }
      : { error: { code: 'EXTRACTION_INVALID', message: 'The model returned output that did not match the expected format.' } };
    host.switchToHttp().getResponse<Response>().status(status).json(body);
  }
}
