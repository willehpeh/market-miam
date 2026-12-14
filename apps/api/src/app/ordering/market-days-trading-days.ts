import { Injectable } from '@nestjs/common';
import { Instant } from '@market-miam/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { FindLiveMarketDay, LiveDish } from '@market-miam/market-days';
import {
  DishOnMenu,
  DishOnSale,
  DishPricing,
  EndingDay,
  FlatPricing,
  NoTradingDay,
  ScheduledTradingDay,
  SoldOutDish,
  TradingDay,
  TradingDays,
  VariantPricing,
  VendorMarketDay,
} from '@market-miam/ordering';
import { VatRate } from '@market-miam/shared-kernel';

const NOT_YET_OPEN_PHASES = ['due', 'future'];
const ENDED_PHASES = ['over', 'past'];

@Injectable()
export class MarketDaysTradingDays implements TradingDays {
  constructor(private readonly queries: QueryGateway) {}

  async on(day: VendorMarketDay): Promise<TradingDay & EndingDay> {
    const { vendorId, marketId, date } = day.value();
    const liveDay = await this.queries.execute(new FindLiveMarketDay(vendorId, marketId, date));
    if (!liveDay) {
      return new NoTradingDay();
    }
    return new ScheduledTradingDay({
      closed: liveDay.closed,
      opened: !NOT_YET_OPEN_PHASES.includes(liveDay.phase),
      ended: ENDED_PHASES.includes(liveDay.phase),
      takingOrders: liveDay.takesOrders,
      paused: liveDay.pause !== undefined,
      endsAt: new Instant(liveDay.endsAt),
      menu: new Map(liveDay.dishes.map(dish => [dish.itemId, this.dishOnMenu(dish)])),
    });
  }

  private dishOnMenu(dish: LiveDish): DishOnMenu {
    return dish.soldOut ? new SoldOutDish() : new DishOnSale(dish.name, this.pricingOf(dish), this.vatRateOf(dish));
  }

  private vatRateOf({ vatBasisPoints }: LiveDish): VatRate | undefined {
    return vatBasisPoints === undefined ? undefined : VatRate.fromBasisPoints(vatBasisPoints);
  }

  private pricingOf({ price, variants = [] }: LiveDish): DishPricing {
    return price === undefined
      ? new VariantPricing(Object.fromEntries(variants.filter(variant => !variant.soldOut).map(variant => [variant.name, variant.price])))
      : new FlatPricing(price);
  }
}
