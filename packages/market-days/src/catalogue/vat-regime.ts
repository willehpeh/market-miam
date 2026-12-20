import { VatRegimeNotDeclaredError } from './vat-regime-not-declared.error';
import { VendorUnderFranchiseError } from './vendor-under-franchise.error';

export class VatRegime {
  constructor(private readonly declared: string | undefined) {}

  allowRates(): void {
    if (this.declared === undefined) {
      throw new VatRegimeNotDeclaredError();
    }
    if (this.declared === 'franchise') {
      throw new VendorUnderFranchiseError();
    }
  }
}
