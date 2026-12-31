import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Clock, LocalDate, None, Option, Some } from '@market-miam/common';
import { FindMarketDay } from './find-market-day';
import { MarketDayOccurrence } from './upcoming-market-days-view';
import { MarketScheduleViews } from './market-schedule-views';
import { MarketDayViews } from '../market-day-view/market-day-views';
import { CatalogueViews } from '../catalogue-view/catalogue-views';
import { MarketPricesViews } from '../market-prices-view/market-prices-views';
import { dayMenus, leftOffBy, menuFor } from './day-menus';
import { scheduledDayAt } from './scheduled-days';
import { calledOff, standingOf } from './market-day-clock';

@QueryHandler(FindMarketDay)
export class FindMarketDayHandler implements IQueryHandler<FindMarketDay> {
  constructor(
    private readonly views: MarketScheduleViews,
    private readonly menus: MarketDayViews,
    private readonly catalogues: CatalogueViews,
    private readonly prices: MarketPricesViews,
    private readonly clock: Clock,
  ) {}

  async execute(query: FindMarketDay): Promise<Option<MarketDayOccurrence>> {
    const date = new LocalDate(query.date);
    const { schedules } = await this.views.forVendor(query.vendorId);
    const covering = scheduledDayAt(schedules, query.marketId, date);
    if (!covering) {
      return new None();
    }
    const { schedule: scheduled, occurrence } = covering;
    const now = this.clock.now().inParis();
    const { absent } = occurrence;
    const day = menuFor(
      await dayMenus({ catalogues: this.catalogues, menus: this.menus, prices: this.prices }, query.vendorId, query.date, query.date),
      scheduled.marketId,
      query.date,
    );
    const menu = absent ? undefined : day;
    return new Some({
      scheduleId: scheduled.scheduleId,
      marketId: scheduled.marketId,
      date: occurrence.date,
      day: occurrence.day,
      startTime: occurrence.startTime,
      endTime: occurrence.endTime,
      absent,
      ...standingOf(occurrence, now),
      items: menu?.items ?? [],
      closed: day?.closed ?? false,
      calledOff: calledOff(occurrence, day?.closedAt),
      soldOutItemIds: menu?.soldOutItemIds ?? [],
      soldOutVariantIds: menu?.soldOutVariantIds ?? {},
      ...leftOffBy(menu),
      outcomes: menu?.outcomes ?? {},
      market: scheduled.market,
    });
  }
}
