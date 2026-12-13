import { BusinessIdentityView } from './business-identity-view';
import { BusinessIdentityViews } from './business-identity-views';
import { BusinessIdentityViewStore } from './business-identity-view.store';

type Part = 'identity' | 'name';

type Held = BusinessIdentityView & Record<Part, string | null>;

export class InMemoryBusinessIdentityViews implements BusinessIdentityViews, BusinessIdentityViewStore {
  private readonly held = new Map<string, Held>();

  async findByVendor(vendorId: string): Promise<BusinessIdentityView | undefined> {
    const held = this.held.get(vendorId);
    return held && { changedAt: held.changedAt };
  }

  recordIdentity(vendorId: string, fingerprint: string, changedAt: string | null): Promise<void> {
    return this.record(vendorId, 'identity', fingerprint, changedAt);
  }

  recordName(vendorId: string, fingerprint: string, changedAt: string | null): Promise<void> {
    return this.record(vendorId, 'name', fingerprint, changedAt);
  }

  async remove(vendorId: string): Promise<void> {
    this.held.delete(vendorId);
  }

  async clear(): Promise<void> {
    this.held.clear();
  }

  private async record(vendorId: string, part: Part, fingerprint: string, changedAt: string | null): Promise<void> {
    const held = this.held.get(vendorId) ?? { identity: null, name: null, changedAt: null };
    if (held[part] !== fingerprint) {
      this.held.set(vendorId, { ...held, [part]: fingerprint, changedAt });
    }
  }
}
