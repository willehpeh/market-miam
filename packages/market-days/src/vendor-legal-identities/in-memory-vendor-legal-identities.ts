import { VendorId } from '@market-miam/shared-kernel';
import { VatRegime } from '../catalogue/vat-regime';
import { VendorLegalIdentities } from './vendor-legal-identities';

export class InMemoryVendorLegalIdentities implements VendorLegalIdentities {
  private readonly regimes = new Map<string, string>();

  provide(vendorId: string, vatRegime: string): void {
    this.regimes.set(vendorId, vatRegime);
  }

  async isCompleteFor(vendorId: VendorId): Promise<boolean> {
    return this.regimes.has(vendorId.value());
  }

  async vatRegimeOf(vendorId: VendorId): Promise<VatRegime> {
    return new VatRegime(this.regimes.get(vendorId.value()));
  }
}
