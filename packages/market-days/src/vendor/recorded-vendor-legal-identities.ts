import { VendorId } from '@market-miam/shared-kernel';
import { VendorLegalIdentities } from '../vendor-legal-identities';
import { VatRegime } from './vat-regime';
import { Vendors } from './vendors';

export class RecordedVendorLegalIdentities implements VendorLegalIdentities {
  constructor(private readonly vendors: Vendors) {}

  async isCompleteFor(vendorId: VendorId): Promise<boolean> {
    const vendor = await this.vendors.forVendor(vendorId);
    return vendor.hasCompleteLegalIdentity();
  }

  async vatRegimeOf(vendorId: VendorId): Promise<VatRegime> {
    const vendor = await this.vendors.forVendor(vendorId);
    return vendor.vatRegime();
  }
}
