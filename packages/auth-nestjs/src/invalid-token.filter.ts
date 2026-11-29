import { ArgumentsHost, Catch, ExceptionFilter, UnauthorizedException } from '@nestjs/common';
import { InvalidTokenError } from '@market-miam/auth';
import { Response } from 'express';

@Catch(InvalidTokenError)
export class InvalidTokenFilter implements ExceptionFilter {
  catch(_error: InvalidTokenError, host: ArgumentsHost): void {
    const refusal = new UnauthorizedException();
    host.switchToHttp().getResponse<Response>().status(refusal.getStatus()).json(refusal.getResponse());
  }
}
