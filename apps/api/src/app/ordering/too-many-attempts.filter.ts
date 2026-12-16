import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { TooManyAttemptsError } from './too-many-attempts.error';

@Catch(TooManyAttemptsError)
export class TooManyAttemptsFilter implements ExceptionFilter {
  catch(refusal: TooManyAttemptsError, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>()
      .status(HttpStatus.TOO_MANY_REQUESTS)
      .setHeader('Retry-After', String(refusal.secondsToWait))
      .end();
  }
}
