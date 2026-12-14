import { DomainError } from '@market-miam/common';

export class UnknownRefundError extends DomainError {
  override readonly name = 'UnknownRefundError';

  constructor() {
    super('No such refund in the book');
  }
}
