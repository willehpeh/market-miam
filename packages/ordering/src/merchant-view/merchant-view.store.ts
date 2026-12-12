export abstract class MerchantViewStore {
  abstract start(vendorId: string): Promise<void>;
  abstract fail(vendorId: string): Promise<void>;
  abstract confirm(vendorId: string): Promise<void>;
  abstract enable(vendorId: string): Promise<void>;
  abstract disable(vendorId: string): Promise<void>;
  abstract clear(): Promise<void>;
}
