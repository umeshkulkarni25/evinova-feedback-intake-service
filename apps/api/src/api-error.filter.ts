import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { Response } from 'express';
import { ErrorBody } from '@feedback/contract';
import { ExtractionInvalidError } from './feedback/errors';

// Maps domain errors to the stable { error: { code, message } } body.
@Catch(ExtractionInvalidError)
export class ApiErrorFilter implements ExceptionFilter {
  catch(_error: ExtractionInvalidError, host: ArgumentsHost) {
    const body: ErrorBody = {
      error: { code: 'EXTRACTION_INVALID', message: 'The model returned output that did not match the expected format.' },
    };
    host.switchToHttp().getResponse<Response>().status(502).json(body);
  }
}
