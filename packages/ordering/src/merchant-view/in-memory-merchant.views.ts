import { VendorId } from '@market-miam/shared-kernel';
import { MerchantView, RegistrationStatus, unregisteredMerchant } from './merchant-view';
import { MerchantViews } from './merchant-views';
import { MerchantViewStore } from './merchant-view.store';

export class InMemoryMerchantViews implements MerchantViews, MerchantViewStore {
  private readonly merchants = new Map<string, MerchantView>();

  async findByVendor(vendorId: VendorId): Promise<MerchantView | undefined> {
    return this.merchants.get(vendorId.value());
  }

  async startRegistration(vendorId: string): Promise<void> {
    this.recordRegistration(vendorId, 'started', false);
  }

  async failRegistration(vendorId: string): Promise<void> {
    this.recordRegistration(vendorId, 'failed', false);
  }

  async confirmRegistration(vendorId: string): Promise<void> {
    this.recordRegistration(vendorId, 'confirmed', true);
  }

  async enable(vendorId: string): Promise<void> {
    this.merchants.set(vendorId, { ...this.viewOf(vendorId), canTakePayments: true });
  }

  async disable(vendorId: string): Promise<void> {
    this.merchants.set(vendorId, { ...this.viewOf(vendorId), canTakePayments: false });
  }

  async provideDetails(vendorId: string): Promise<void> {
    this.recordDetails(vendorId, false);
  }

  async awaitDetails(vendorId: string): Promise<void> {
    this.recordDetails(vendorId, true);
  }

  async clear(): Promise<void> {
    this.merchants.clear();
  }

  private recordRegistration(vendorId: string, registration: RegistrationStatus, awaitingDetails: boolean): void {
    this.merchants.set(vendorId, { canTakePayments: false, registration, awaitingDetails });
  }

  private recordDetails(vendorId: string, awaitingDetails: boolean): void {
    this.merchants.set(vendorId, { ...this.viewOf(vendorId), awaitingDetails });
  }

  private viewOf(vendorId: string): MerchantView {
    return this.merchants.get(vendorId) ?? unregisteredMerchant;
  }
}
