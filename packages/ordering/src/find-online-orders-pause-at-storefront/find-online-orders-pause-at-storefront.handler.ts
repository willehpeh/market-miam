import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { MarketId } from '@market-miam/shared-kernel';
import { OnlineOrdersPauses, OnlineOrdersPauseView } from '../online-orders-pause';
import { VendorMarketDay } from '../order';
import { PublishedStorefronts, Subdomain } from '../published-storefronts';
import { FindOnlineOrdersPauseAtStorefront } from './find-online-orders-pause-at-storefront';

@QueryHandler(FindOnlineOrdersPauseAtStorefront)
export class FindOnlineOrdersPauseAtStorefrontHandler implements IQueryHandler<FindOnlineOrdersPauseAtStorefront> {
  constructor(
    private readonly storefronts: PublishedStorefronts,
    private readonly pauses: OnlineOrdersPauses,
    private readonly clock: Clock,
  ) {}

  async execute({ subdomain, marketId }: FindOnlineOrdersPauseAtStorefront): Promise<OnlineOrdersPauseView> {
    const vendor = await this.storefronts.vendorPublishingAt(new Subdomain(subdomain));
    const pause = await this.pauses.forDay(new VendorMarketDay(vendor, new MarketId(marketId), this.clock.todayInParis()));
    return pause.viewAt(this.clock.now());
  }
}
