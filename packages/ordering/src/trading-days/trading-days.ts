import { EndingDay, PausableDay, TradingDay, VendorMarketDay } from '../order';

export abstract class TradingDays {
  abstract on(day: VendorMarketDay): Promise<TradingDay & EndingDay & PausableDay>;
}
