import { MerchantView } from './merchant-view';
import { MerchantViews } from './merchant-views';
import { MerchantViewStore } from './merchant-view.store';

export class InMemoryMerchantViews implements MerchantViews, MerchantViewStore {
  private readonly merchants = new Map<string, MerchantView>();

  findByVendor(vendorId: string): Promise<MerchantView | undefined> {
    return Promise.resolve(this.merchants.get(vendorId));
  }

  async enable(vendorId: string): Promise<void> {
    this.merchants.set(vendorId, { canTakePayments: true });
  }

  async clear(): Promise<void> {
    this.merchants.clear();
  }
}
