import { DomainError } from './domain.error';

export class InvalidPostalCodeError extends DomainError {
  override readonly name = 'InvalidPostalCodeError';

  constructor() {
    super('Code postal must be five digits');
  }
}
