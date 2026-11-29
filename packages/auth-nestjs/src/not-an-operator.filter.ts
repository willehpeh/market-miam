import { ArgumentsHost, Catch, ExceptionFilter, ForbiddenException } from '@nestjs/common';
import { NotAnOperatorError } from '@market-miam/auth';
import { Response } from 'express';

@Catch(NotAnOperatorError)
export class NotAnOperatorFilter implements ExceptionFilter {
  catch(_error: NotAnOperatorError, host: ArgumentsHost): void {
    const refusal = new ForbiddenException();
    host.switchToHttp().getResponse<Response>().status(refusal.getStatus()).json(refusal.getResponse());
  }
}
