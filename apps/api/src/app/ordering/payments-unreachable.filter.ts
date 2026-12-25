import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { PaymentsUnreachableError } from '@market-miam/ordering';

@Catch(PaymentsUnreachableError)
export class PaymentsUnreachableFilter implements ExceptionFilter {
  catch(_: PaymentsUnreachableError, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(HttpStatus.SERVICE_UNAVAILABLE)
      .json({ statusCode: HttpStatus.SERVICE_UNAVAILABLE, message: 'Service Unavailable' });
  }
}
