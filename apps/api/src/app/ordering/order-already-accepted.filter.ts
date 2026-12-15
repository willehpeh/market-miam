import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { OrderAlreadyAcceptedError } from '@market-miam/ordering';

@Catch(OrderAlreadyAcceptedError)
export class OrderAlreadyAcceptedFilter implements ExceptionFilter {
  catch(_: OrderAlreadyAcceptedError, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>().status(HttpStatus.CONFLICT).json({ refused: 'already-accepted' });
  }
}
