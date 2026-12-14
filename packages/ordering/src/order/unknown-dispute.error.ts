import { DomainError } from '@market-miam/common';

export class UnknownDisputeError extends DomainError {
  override readonly name = 'UnknownDisputeError';

  constructor() {
    super('No such dispute in the book');
  }
}
