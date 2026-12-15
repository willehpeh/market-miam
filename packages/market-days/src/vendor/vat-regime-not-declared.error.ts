import { DomainError } from '@market-miam/common';

export class VatRegimeNotDeclaredError extends DomainError {
  override readonly name = 'VatRegimeNotDeclaredError';

  constructor() {
    super('A vendor declares their VAT regime with their legal identity, before setting VAT rates');
  }
}
