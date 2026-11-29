import { DomainError } from '@market-miam/common';

export class TermsOfSaleNotAcceptedError extends DomainError {
  override readonly name = 'TermsOfSaleNotAcceptedError';

  constructor() {
    super('No terms of sale accepted');
  }
}
