import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { OrderClosedError } from '@market-miam/ordering';

@Catch(OrderClosedError)
export class OrderClosedFilter implements ExceptionFilter {
  catch(closed: OrderClosedError, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>().status(HttpStatus.CONFLICT).json({ refused: closed.reason });
  }
}
