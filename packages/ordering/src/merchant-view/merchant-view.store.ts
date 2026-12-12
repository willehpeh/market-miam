export abstract class MerchantViewStore {
  abstract startRegistration(vendorId: string): Promise<void>;
  abstract failRegistration(vendorId: string): Promise<void>;
  abstract confirmRegistration(vendorId: string): Promise<void>;
  abstract enable(vendorId: string): Promise<void>;
  abstract disable(vendorId: string): Promise<void>;
  abstract provideDetails(vendorId: string): Promise<void>;
  abstract awaitDetails(vendorId: string): Promise<void>;
  abstract clear(): Promise<void>;
}
