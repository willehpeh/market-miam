import { DomainError } from '@market-miam/common';

export class VendorUnderFranchiseError extends DomainError {
  override readonly name = 'VendorUnderFranchiseError';

  constructor() {
    super('A vendor under the franchise en base charges no VAT, so sets no VAT rate');
  }
}
