import { VendorId } from '@market-miam/shared-kernel';
import { MerchantView } from './merchant-view';

export abstract class MerchantViews {
  abstract findByVendor(vendorId: VendorId): Promise<MerchantView | undefined>;
}
