import { DomainError } from '@market-miam/common';

export class InvalidPauseLengthError extends DomainError {
  override readonly name = 'InvalidPauseLengthError';

  constructor() {
    super('A pause lasts a whole number of minutes above zero');
  }
}
