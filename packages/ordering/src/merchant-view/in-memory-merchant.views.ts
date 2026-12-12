import { MerchantView } from './merchant-view';
import { MerchantViews } from './merchant-views';
import { MerchantViewStore } from './merchant-view.store';

export class InMemoryMerchantViews implements MerchantViews, MerchantViewStore {
  private readonly merchants = new Map<string, MerchantView>();

  async findByVendor(vendorId: string): Promise<MerchantView | undefined> {
    return this.merchants.get(vendorId);
  }

  async start(vendorId: string): Promise<void> {
    this.merchants.set(vendorId, { canTakePayments: false, registration: 'started' });
  }

  async fail(vendorId: string): Promise<void> {
    this.merchants.set(vendorId, { canTakePayments: false, registration: 'failed' });
  }

  async enable(vendorId: string): Promise<void> {
    this.merchants.set(vendorId, { canTakePayments: true });
  }

  async disable(vendorId: string): Promise<void> {
    this.merchants.set(vendorId, { canTakePayments: false });
  }

  async clear(): Promise<void> {
    this.merchants.clear();
  }
}
