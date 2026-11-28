import { Injectable } from '@nestjs/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindVendorPublishingAt, IsStorefrontPublished } from '@market-miam/market-days';
import { PublishedStorefronts, StorefrontNotPublishedError } from '@market-miam/ordering';
import { VendorId } from '@market-miam/shared-kernel';

@Injectable()
export class MarketDaysPublishedStorefronts implements PublishedStorefronts {
  constructor(private readonly queries: QueryGateway) {}

  async requirePublished(vendorId: VendorId): Promise<void> {
    if (!(await this.queries.execute(new IsStorefrontPublished(vendorId.value())))) {
      throw new StorefrontNotPublishedError();
    }
  }

  async vendorPublishingAt(subdomain: string): Promise<VendorId> {
    const vendorId = await this.queries.execute(new FindVendorPublishingAt(subdomain));
    if (vendorId === undefined) {
      throw new StorefrontNotPublishedError();
    }
    return new VendorId(vendorId);
  }
}
