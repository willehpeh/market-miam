import { VendorId } from '@market-miam/shared-kernel';
import { PublishedStorefronts } from './published-storefronts';
import { StorefrontNotPublishedError } from './storefront-not-published.error';

export class InMemoryPublishedStorefronts implements PublishedStorefronts {
  private readonly published = new Set<string>();
  private readonly vendorsAt = new Map<string, string>();

  publish(vendorId: string): void {
    this.published.add(vendorId);
  }

  publishAt(subdomain: string, vendorId: string): void {
    this.publish(vendorId);
    this.vendorsAt.set(subdomain, vendorId);
  }

  async requirePublished(vendorId: VendorId): Promise<void> {
    if (!this.published.has(vendorId.value())) {
      throw new StorefrontNotPublishedError();
    }
  }

  async vendorPublishingAt(subdomain: string): Promise<VendorId> {
    const vendorId = this.vendorsAt.get(subdomain);
    if (vendorId === undefined) {
      throw new StorefrontNotPublishedError();
    }
    return new VendorId(vendorId);
  }
}
