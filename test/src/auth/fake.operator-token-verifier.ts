import { InvalidTokenError, OperatorTokenVerifier, VerifiedOperator } from '@market-miam/auth';

export class FakeOperatorTokenVerifier implements OperatorTokenVerifier {
  private readonly operators: Map<string, VerifiedOperator>;
  private readonly refusals: Map<string, Error>;

  constructor(operatorsByToken: Record<string, VerifiedOperator>, refusalsByToken: Record<string, Error> = {}) {
    this.operators = new Map(Object.entries(operatorsByToken));
    this.refusals = new Map(Object.entries(refusalsByToken));
  }

  verify(bearerToken: string): Promise<VerifiedOperator> {
    const operator = this.operators.get(bearerToken);
    return operator
      ? Promise.resolve(operator)
      : Promise.reject(this.refusals.get(bearerToken) ?? new InvalidTokenError());
  }
}
