import { Injectable } from '@nestjs/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindVendorPublishingAt, HasPublishedStorefront } from '@market-miam/market-days';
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
    const vendorId = await this.queries.execute(new FindVendorPublishingAt(subdomain.value()));
    if (vendorId === undefined) {
      throw new StorefrontNotPublishedError();
    }
    return new VendorId(vendorId);
  }
}
