import { VendorId } from '@market-miam/shared-kernel';
import { MerchantView, RegistrationStatus, unregisteredMerchant } from './merchant-view';
import { MerchantViews } from './merchant-views';
import { MerchantViewStore } from './merchant-view.store';

export class InMemoryMerchantViews implements MerchantViews, MerchantViewStore {
  private readonly merchants = new Map<string, MerchantView>();

  async findByVendor(vendorId: VendorId): Promise<MerchantView | undefined> {
    return this.merchants.get(vendorId.value());
  }

  async startRegistration(vendorId: VendorId): Promise<void> {
    this.recordRegistration(vendorId, 'started', false);
  }

  async failRegistration(vendorId: VendorId): Promise<void> {
    this.recordRegistration(vendorId, 'failed', false);
  }

  async confirmRegistration(vendorId: VendorId): Promise<void> {
    this.recordRegistration(vendorId, 'confirmed', true);
  }

  async enable(vendorId: VendorId): Promise<void> {
    this.merchants.set(vendorId.value(), { ...this.viewOf(vendorId), canTakePayments: true });
  }

  async disable(vendorId: VendorId): Promise<void> {
    this.merchants.set(vendorId.value(), { ...this.viewOf(vendorId), canTakePayments: false });
  }

  async provideDetails(vendorId: VendorId): Promise<void> {
    this.recordDetails(vendorId, false);
  }

  async awaitDetails(vendorId: VendorId): Promise<void> {
    this.recordDetails(vendorId, true);
  }

  async clear(): Promise<void> {
    this.merchants.clear();
  }

  private recordRegistration(vendorId: VendorId, registration: RegistrationStatus, awaitingDetails: boolean): void {
    this.merchants.set(vendorId.value(), { canTakePayments: false, registration, awaitingDetails });
  }

  private recordDetails(vendorId: VendorId, awaitingDetails: boolean): void {
    this.merchants.set(vendorId.value(), { ...this.viewOf(vendorId), awaitingDetails });
  }

  private viewOf(vendorId: VendorId): MerchantView {
    return this.merchants.get(vendorId.value()) ?? unregisteredMerchant;
  }
}
