import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { OrderNotPaidError } from '@market-miam/ordering';

@Catch(OrderNotPaidError)
export class OrderNotPaidFilter implements ExceptionFilter {
  catch(_: OrderNotPaidError, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>().status(HttpStatus.CONFLICT).json({ refused: 'not-paid' });
  }
}
