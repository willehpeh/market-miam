import { BusinessIdentityView } from './business-identity-view';
import { BusinessIdentityViews } from './business-identity-views';
import { BusinessIdentityViewStore } from './business-identity-view.store';

export class InMemoryBusinessIdentityViews implements BusinessIdentityViews, BusinessIdentityViewStore {
  private readonly identities = new Map<string, BusinessIdentityView>();

  findByVendor(vendorId: string): Promise<BusinessIdentityView | undefined> {
    return Promise.resolve(this.identities.get(vendorId));
  }

  async recordIdentity(vendorId: string, changedAt: string): Promise<void> {
    this.identities.set(vendorId, { changedAt });
  }

  async clear(): Promise<void> {
    this.identities.clear();
  }
}
