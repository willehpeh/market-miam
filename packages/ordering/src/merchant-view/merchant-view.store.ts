export abstract class MerchantViewStore {
  abstract enable(vendorId: string): Promise<void>;
  abstract disable(vendorId: string): Promise<void>;
  abstract clear(): Promise<void>;
}
