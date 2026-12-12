import { MerchantView, RegistrationStatus } from './merchant-view';
import { MerchantViews } from './merchant-views';
import { MerchantViewStore } from './merchant-view.store';

export class InMemoryMerchantViews implements MerchantViews, MerchantViewStore {
  private readonly merchants = new Map<string, MerchantView>();

  async findByVendor(vendorId: string): Promise<MerchantView | undefined> {
    return this.merchants.get(vendorId);
  }

  async startRegistration(vendorId: string): Promise<void> {
    this.recordRegistration(vendorId, 'started');
  }

  async failRegistration(vendorId: string): Promise<void> {
    this.recordRegistration(vendorId, 'failed');
  }

  async confirmRegistration(vendorId: string): Promise<void> {
    this.recordRegistration(vendorId, 'confirmed');
  }

  async enable(vendorId: string): Promise<void> {
    this.merchants.set(vendorId, { ...this.viewOf(vendorId), canTakePayments: true });
  }

  async disable(vendorId: string): Promise<void> {
    this.merchants.set(vendorId, { ...this.viewOf(vendorId), canTakePayments: false });
  }

  async clear(): Promise<void> {
    this.merchants.clear();
  }

  private recordRegistration(vendorId: string, registration: RegistrationStatus): void {
    this.merchants.set(vendorId, { canTakePayments: false, registration });
  }

  private viewOf(vendorId: string): MerchantView {
    return this.merchants.get(vendorId) ?? { canTakePayments: false, registration: 'not-started' };
  }
}
