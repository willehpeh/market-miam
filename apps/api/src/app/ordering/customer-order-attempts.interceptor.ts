import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Request } from 'express';
import { Observable } from 'rxjs';
import { CustomerOrderAttempts } from './customer-order-attempts';

@Injectable()
export class CustomerOrderAttemptsInterceptor implements NestInterceptor {
  private readonly unnamedVisitor = 'unnamed';

  constructor(private readonly attempts: CustomerOrderAttempts) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const visitor = context.switchToHttp().getRequest<Request>().header('CF-Connecting-IP') ?? this.unnamedVisitor;
    this.attempts.count(visitor);
    return next.handle();
  }
}
