import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { UnknownOrderError } from '@market-miam/ordering';

@Catch(UnknownOrderError)
export class UnknownOrderFilter implements ExceptionFilter {
  catch(_: UnknownOrderError, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>().status(HttpStatus.NOT_FOUND).json({ statusCode: HttpStatus.NOT_FOUND, message: 'Not Found' });
  }
}
