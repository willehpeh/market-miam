import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { TooManyCheckoutAttemptsError } from './too-many-checkout-attempts.error';

@Catch(TooManyCheckoutAttemptsError)
export class TooManyCheckoutAttemptsFilter implements ExceptionFilter {
  catch(refusal: TooManyCheckoutAttemptsError, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>()
      .status(HttpStatus.TOO_MANY_REQUESTS)
      .setHeader('Retry-After', String(refusal.secondsToWait))
      .end();
  }
}
