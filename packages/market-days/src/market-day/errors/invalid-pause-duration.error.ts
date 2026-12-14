import { DomainError } from '@market-miam/common';

export class InvalidPauseDurationError extends DomainError {
  override readonly name = 'InvalidPauseDurationError';

  constructor() {
    super('A pause lasts a whole number of minutes above zero');
  }
}
