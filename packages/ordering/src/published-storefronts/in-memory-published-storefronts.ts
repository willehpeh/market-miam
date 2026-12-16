import { VendorId } from '@market-miam/shared-kernel';
import { PublishedStorefronts } from './published-storefronts';
import { StorefrontNotPublishedError } from './storefront-not-published.error';
import { Subdomain } from './subdomain';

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

  erase(vendorId: string): void {
    this.published.delete(vendorId);
    [...this.vendorsAt].filter(([, publishing]) => publishing === vendorId).forEach(([subdomain]) => this.vendorsAt.delete(subdomain));
  }

  async requirePublished(vendorId: VendorId): Promise<void> {
    if (!this.published.has(vendorId.value())) {
      throw new StorefrontNotPublishedError();
    }
  }

  async vendorPublishingAt(subdomain: Subdomain): Promise<VendorId> {
    const vendorId = this.vendorsAt.get(subdomain.value());
    if (vendorId === undefined) {
      throw new StorefrontNotPublishedError();
    }
    return new VendorId(vendorId);
  }

  async subdomainOf(vendorId: VendorId): Promise<Subdomain> {
    const subdomain = [...this.vendorsAt].find(([, publishing]) => publishing === vendorId.value());
    if (subdomain === undefined) {
      throw new StorefrontNotPublishedError();
    }
    return new Subdomain(subdomain[0]);
  }
}
