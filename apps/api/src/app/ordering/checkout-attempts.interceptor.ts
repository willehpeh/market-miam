import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { CheckoutAttempts } from './checkout-attempts';

@Injectable()
export class CheckoutAttemptsInterceptor implements NestInterceptor {
  constructor(private readonly attempts: CheckoutAttempts) {}

  intercept(_: ExecutionContext, next: CallHandler): Observable<unknown> {
    this.attempts.count('anyone');
    return next.handle();
  }
}
