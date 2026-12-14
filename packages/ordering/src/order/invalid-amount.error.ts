import { DomainError } from '@market-miam/common';

export class InvalidAmountError extends DomainError {
  override readonly name = 'InvalidAmountError';

  constructor() {
    super('An amount is a whole number of cents above zero');
  }
}
