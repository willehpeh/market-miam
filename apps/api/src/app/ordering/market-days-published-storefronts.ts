import { Injectable } from '@nestjs/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { HasPublishedStorefront } from '@market-miam/market-days';
import { FindVendorAtSubdomain } from '@market-miam/vendors';
import { PublishedStorefronts, StorefrontNotPublishedError, Subdomain } from '@market-miam/ordering';
import { VendorId } from '@market-miam/shared-kernel';

@Injectable()
export class MarketDaysPublishedStorefronts implements PublishedStorefronts {
  constructor(private readonly queries: QueryGateway) {}

  async requirePublished(vendorId: VendorId): Promise<void> {
    if (!(await this.queries.execute(new HasPublishedStorefront(vendorId.value())))) {
      throw new StorefrontNotPublishedError();
    }
  }

  async vendorPublishingAt(subdomain: Subdomain): Promise<VendorId> {
    const vendorId = await this.queries.execute(new FindVendorAtSubdomain(subdomain.value()));
    if (vendorId === undefined) {
      throw new StorefrontNotPublishedError();
    }
    await this.requirePublished(new VendorId(vendorId));
    return new VendorId(vendorId);
  }
}
