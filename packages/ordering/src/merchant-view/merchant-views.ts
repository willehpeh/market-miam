import { MerchantView } from './merchant-view';

export abstract class MerchantViews {
  abstract findByVendor(vendorId: string): Promise<MerchantView | undefined>;
}
