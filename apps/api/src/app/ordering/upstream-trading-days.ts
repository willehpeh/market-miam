import { Injectable } from '@nestjs/common';
import { Instant } from '@market-miam/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindLiveMarketDay, LiveDish } from '@market-miam/market-days';
import { FindVatRegimeOfVendor } from '@market-miam/vendors';
import {
  Choice,
  EndingDay,
  Menu,
  NoTradingDay,
  PausableDay,
  Offering,
  ScheduledTradingDay,
  TradingDay,
  TradingDays,
  VatStandings,
  VendorMarketDay,
} from '@market-miam/ordering';
import { VatRate } from '@market-miam/shared-kernel';

const NOT_YET_OPEN_PHASES = ['due', 'future'];
const ENDED_PHASES = ['over', 'past'];
const OTHER_DAY_PHASES = ['future', 'past'];

@Injectable()
export class UpstreamTradingDays implements TradingDays {
  constructor(private readonly queries: QueryGateway) {}

  async on(day: VendorMarketDay): Promise<TradingDay & EndingDay & PausableDay> {
    const { vendorId, marketId, date } = day.value();
    const [liveDay, vatRegime] = await Promise.all([
      this.queries.execute(new FindLiveMarketDay(vendorId, marketId, date)),
      this.queries.execute(new FindVatRegimeOfVendor(vendorId)),
    ]);
    if (!liveDay) {
      return new NoTradingDay();
    }
    return new ScheduledTradingDay({
      today: !OTHER_DAY_PHASES.includes(liveDay.phase),
      closed: liveDay.closed,
      opened: !NOT_YET_OPEN_PHASES.includes(liveDay.phase),
      ended: ENDED_PHASES.includes(liveDay.phase),
      vatStanding: VatStandings.from(vatRegime, liveDay.usualVatRateSet),
      opensAt: new Instant(liveDay.opensAt),
      endsAt: new Instant(liveDay.endsAt),
      menu: new Menu(liveDay.dishes.flatMap(dish => this.offeringsOf(dish))),
    });
  }

  private offeringsOf(dish: LiveDish): Offering[] {
    if (dish.soldOut) {
      return [];
    }
    const { itemId: dishId, name, price, variants = [] } = dish;
    const vatRate = this.vatRateOf(dish);
    return price === undefined
      ? variants
          .filter(variant => !variant.soldOut)
          .map(variant => new Offering(Choice.from({ dishId, variantId: variant.id }), name, variant.name, variant.price, vatRate))
      : [new Offering(Choice.from({ dishId }), name, undefined, price, vatRate)];
  }

  private vatRateOf({ vatBasisPoints }: LiveDish): VatRate | undefined {
    return vatBasisPoints === undefined ? undefined : VatRate.fromBasisPoints(vatBasisPoints);
  }
}
