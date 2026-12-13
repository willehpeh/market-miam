import { DomainError } from '@market-miam/common';

export class OrderNotPaidError extends DomainError {
  override readonly name = 'OrderNotPaidError';

  constructor() {
    super('The order is not paid');
  }
}
