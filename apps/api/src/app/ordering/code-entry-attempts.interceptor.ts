import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { currentVendor } from '@market-miam/auth-nestjs';
import { CodeEntryAttempts } from './code-entry-attempts';

@Injectable()
export class CodeEntryAttemptsInterceptor implements NestInterceptor {
  constructor(private readonly attempts: CodeEntryAttempts) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    this.attempts.count(currentVendor(undefined, context).vendorId);
    return next.handle();
  }
}
