export abstract class BusinessIdentityViewStore {
  abstract recordIdentity(vendorId: string, fingerprint: string, changedAt: string): Promise<void>;
  abstract recordName(vendorId: string, fingerprint: string, changedAt: string): Promise<void>;
  abstract clear(): Promise<void>;
}
