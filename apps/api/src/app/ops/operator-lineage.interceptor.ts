import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { CurrentLineage } from '@market-miam/event-sourcing';
import { OperatorRequest, VERIFIED_OPERATOR } from '@market-miam/auth-nestjs';
import { OperatorNotVerifiedError } from './operator-not-verified.error';

// Runs an operator route inside the request's lineage plus the operator's Auth0 id, so
// every event it records carries them in its metadata (ADR 0060). Goes on a class that
// OperatorAuthGuard guards.
@Injectable()
export class OperatorLineageInterceptor implements NestInterceptor {
  constructor(private readonly lineage: CurrentLineage) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const operator = context.switchToHttp().getRequest<OperatorRequest>()[VERIFIED_OPERATOR];
    if (!operator) {
      throw new OperatorNotVerifiedError();
    }
    return new Observable((subscriber) =>
      this.lineage.runForOperator(operator.operatorId, () => next.handle().subscribe(subscriber)),
    );
  }
}
