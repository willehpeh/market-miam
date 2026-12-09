import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { TooManyCheckoutAttemptsError } from './too-many-checkout-attempts.error';

@Catch(TooManyCheckoutAttemptsError)
export class TooManyCheckoutAttemptsFilter implements ExceptionFilter {
  catch(_: TooManyCheckoutAttemptsError, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>().status(HttpStatus.TOO_MANY_REQUESTS).end();
  }
}
