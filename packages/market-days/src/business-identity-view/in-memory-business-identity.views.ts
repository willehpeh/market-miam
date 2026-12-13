import { BusinessIdentityView } from './business-identity-view';
import { BusinessIdentityViews } from './business-identity-views';
import { BusinessIdentityViewStore } from './business-identity-view.store';

export class InMemoryBusinessIdentityViews implements BusinessIdentityViews, BusinessIdentityViewStore {
  private readonly identities = new Map<string, BusinessIdentityView & { identity: string | null; name: string | null }>();

  async findByVendor(vendorId: string): Promise<BusinessIdentityView | undefined> {
    const held = this.identities.get(vendorId);
    return held && { changedAt: held.changedAt };
  }

  async recordIdentity(vendorId: string, fingerprint: string, changedAt: string | null): Promise<void> {
    const held = this.identities.get(vendorId);
    if (held?.identity !== fingerprint) {
      this.identities.set(vendorId, { name: held?.name ?? null, identity: fingerprint, changedAt });
    }
  }

  async recordName(vendorId: string, fingerprint: string, changedAt: string | null): Promise<void> {
    const held = this.identities.get(vendorId);
    if (held?.name !== fingerprint) {
      this.identities.set(vendorId, { identity: held?.identity ?? null, name: fingerprint, changedAt });
    }
  }

  async remove(vendorId: string): Promise<void> {
    this.identities.delete(vendorId);
  }

  async clear(): Promise<void> {
    this.identities.clear();
  }
}
