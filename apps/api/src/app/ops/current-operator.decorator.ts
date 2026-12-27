import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { VerifiedOperator } from '@market-miam/auth';
import { OperatorRequest, VERIFIED_OPERATOR } from '@market-miam/auth-nestjs';
import { OperatorNotVerifiedError } from './operator-not-verified.error';

export function currentOperator(_data: unknown, context: ExecutionContext): VerifiedOperator {
  const operator = context.switchToHttp().getRequest<OperatorRequest>()[VERIFIED_OPERATOR];
  if (!operator) {
    throw new OperatorNotVerifiedError();
  }
  return operator;
}

export const CurrentOperator = createParamDecorator(currentOperator);
