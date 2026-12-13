import { BusinessIdentityView } from './business-identity-view';
import { BusinessIdentityViews } from './business-identity-views';
import { BusinessIdentityViewStore } from './business-identity-view.store';

export class InMemoryBusinessIdentityViews implements BusinessIdentityViews, BusinessIdentityViewStore {
  private readonly identities = new Map<string, BusinessIdentityView & { identity: string | null }>();

  async findByVendor(vendorId: string): Promise<BusinessIdentityView | undefined> {
    const held = this.identities.get(vendorId);
    return held && { changedAt: held.changedAt };
  }

  async recordIdentity(vendorId: string, fingerprint: string, changedAt: string): Promise<void> {
    if (this.identities.get(vendorId)?.identity !== fingerprint) {
      this.identities.set(vendorId, { identity: fingerprint, changedAt });
    }
  }

  async recordName(vendorId: string, changedAt: string): Promise<void> {
    this.identities.set(vendorId, { identity: this.identities.get(vendorId)?.identity ?? null, changedAt });
  }

  async clear(): Promise<void> {
    this.identities.clear();
  }
}
