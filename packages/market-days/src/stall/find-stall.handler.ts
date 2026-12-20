import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { MarketScheduleViews } from '../market-schedule-view/market-schedule-views';
import { VendorStorefrontViews } from '../vendor-storefront-view/vendor-storefront-views';
import { FindStall } from './find-stall';
import { StallView } from './stall-view';

@QueryHandler(FindStall)
export class FindStallHandler implements IQueryHandler<FindStall> {
  constructor(
    private readonly storefronts: VendorStorefrontViews,
    private readonly schedules: MarketScheduleViews,
  ) {}

  async execute({ vendorId, marketId }: FindStall): Promise<StallView | undefined> {
    const [storefront, { schedules }] = await Promise.all([
      this.storefronts.findByVendor(vendorId),
      this.schedules.forVendor(vendorId),
    ]);
    const schedule = schedules.find((each) => each.marketId === marketId);
    if (!storefront || !schedule) {
      return undefined;
    }
    return { name: storefront.name, market: schedule.market.name };
  }
}
