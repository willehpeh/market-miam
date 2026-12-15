import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { PaymentNotTakenError } from '@market-miam/ordering';

@Catch(PaymentNotTakenError)
export class PaymentNotTakenFilter implements ExceptionFilter {
  catch(_: PaymentNotTakenError, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(HttpStatus.SERVICE_UNAVAILABLE)
      .json({ statusCode: HttpStatus.SERVICE_UNAVAILABLE, message: 'Service Unavailable' });
  }
}
