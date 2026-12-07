import { DomainError } from '@market-miam/common';

export class CustomerNameTooLongError extends DomainError {
  override readonly name = 'CustomerNameTooLongError';

  constructor() {
    super('Customer name over 50 characters');
  }
}
