import { VendorId } from '@market-miam/shared-kernel';
import { VatRegime } from '../catalogue/vat-regime';

export abstract class VendorLegalIdentities {
  abstract isCompleteFor(vendorId: VendorId): Promise<boolean>;
  abstract vatRegimeOf(vendorId: VendorId): Promise<VatRegime>;
}
