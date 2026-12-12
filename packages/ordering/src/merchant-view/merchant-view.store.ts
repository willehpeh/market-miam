export abstract class MerchantViewStore {
  abstract start(vendorId: string): Promise<void>;
  abstract enable(vendorId: string): Promise<void>;
  abstract disable(vendorId: string): Promise<void>;
  abstract clear(): Promise<void>;
}
