export abstract class BusinessIdentityViewStore {
  abstract recordIdentity(vendorId: string, fingerprint: string, changedAt: string | null): Promise<void>;
  abstract recordName(vendorId: string, fingerprint: string, changedAt: string | null): Promise<void>;
  abstract clear(): Promise<void>;
}
