import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { StoredEvent } from '@market-miam/event-sourcing';
import { Clock, Instant, LocalDate } from '@market-miam/common';
import { MarketId, VendorId, VendorScopedEvents } from '@market-miam/shared-kernel';
import { MarketDayEvent, MarketDayId } from '../market-day';
import { MarketScheduleViews } from '../market-schedule-view/market-schedule-views';
import { CatalogueViews } from '../catalogue-view/catalogue-views';
import { MarketPricesViews } from '../market-prices-view/market-prices-views';
import { priced } from '../market-prices-view/priced-items';
import { ScheduledDay, scheduledDayAt } from '../market-schedule-view/scheduled-days';
import { endsAt, standingOf } from '../market-schedule-view/market-day-clock';
import { FindLiveMarketDay } from './find-live-market-day';
import { LiveMarketDay } from './live-market-day';
import { Stand } from './stand';
import { VendorLegalIdentityViews } from '../vendor-legal-identity-view/vendor-legal-identity-views';

@QueryHandler(FindLiveMarketDay)
export class FindLiveMarketDayHandler implements IQueryHandler<FindLiveMarketDay> {
  constructor(
    private readonly vendorEvents: VendorScopedEvents,
    private readonly schedules: MarketScheduleViews,
    private readonly catalogues: CatalogueViews,
    private readonly prices: MarketPricesViews,
    private readonly clock: Clock,
    private readonly legalIdentities: VendorLegalIdentityViews,
  ) {}

  async execute({ vendorId, marketId, date }: FindLiveMarketDay): Promise<LiveMarketDay | undefined> {
    const day = new LocalDate(date);
    const id = new MarketDayId(new MarketId(marketId), day);
    const [events, scheduled, { items, usualVatBasisPoints }, marketPrices, identity] = await Promise.all([
      this.vendorEvents.load(id.streamIdFor(new VendorId(vendorId))) as Promise<StoredEvent<MarketDayEvent>[]>,
      this.scheduledDay(vendorId, marketId, day),
      this.catalogues.forVendor(vendorId),
      this.prices.forVendor(vendorId),
      this.legalIdentities.findByVendor(vendorId),
    ]);
    if (!scheduled) {
      return undefined;
    }
    const now = this.clock.now().inParis();
    const { phase } = standingOf(scheduled, now);
    const stand = new Stand();
    events.forEach(event => stand.apply(event));
    const pricesAtMarket = marketPrices.find(market => market.marketId === marketId)?.prices ?? {};
    const underFranchise = identity?.vatRegime === 'franchise';
    const takesOrders = identity !== undefined && (underFranchise || usualVatBasisPoints !== undefined);
    const pricedItems = priced(items, pricesAtMarket);
    const vatRated = underFranchise
      ? { dishes: pricedItems.map(dish => ({ ...dish, vatBasisPoints: undefined })), usualRate: undefined }
      : { dishes: pricedItems, usualRate: usualVatBasisPoints };
    return stand.answer(phase, vatRated.dishes, vatRated.usualRate, takesOrders, Instant.fromParis(endsAt(scheduled)).value(), now.time());
  }

  private async scheduledDay(vendorId: string, marketId: string, date: LocalDate): Promise<ScheduledDay | undefined> {
    const { schedules } = await this.schedules.forVendor(vendorId);
    return scheduledDayAt(schedules, marketId, date)?.occurrence;
  }
}
