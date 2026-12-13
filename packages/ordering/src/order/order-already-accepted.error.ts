import { DomainError } from '@market-miam/common';

export class OrderAlreadyAcceptedError extends DomainError {
  override readonly name = 'OrderAlreadyAcceptedError';

  constructor() {
    super('The order is already accepted');
  }
}
