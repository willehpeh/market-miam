import { VendorId } from '@market-miam/shared-kernel';

export abstract class MerchantViewStore {
  abstract startRegistration(vendorId: VendorId): Promise<void>;
  abstract failRegistration(vendorId: VendorId): Promise<void>;
  abstract confirmRegistration(vendorId: VendorId): Promise<void>;
  abstract enable(vendorId: VendorId): Promise<void>;
  abstract disable(vendorId: VendorId): Promise<void>;
  abstract provideDetails(vendorId: VendorId): Promise<void>;
  abstract awaitDetails(vendorId: VendorId): Promise<void>;
  abstract clear(): Promise<void>;
}
