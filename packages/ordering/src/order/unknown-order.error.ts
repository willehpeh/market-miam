import { DomainError } from '@market-miam/common';

export class UnknownOrderError extends DomainError {
  override readonly name = 'UnknownOrderError';

  constructor() {
    super('No such order in the book');
  }
}
