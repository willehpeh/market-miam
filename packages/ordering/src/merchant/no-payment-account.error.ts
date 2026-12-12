import { DomainError } from '@market-miam/common';

export class NoPaymentAccountError extends DomainError {
  override readonly name = 'NoPaymentAccountError';

  constructor() {
    super('The merchant has no payment account');
  }
}
