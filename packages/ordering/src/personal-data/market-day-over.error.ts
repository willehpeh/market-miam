import { VendorMarketDay } from '../order';

export class MarketDayOverError extends Error {
  override readonly name = 'MarketDayOverError';

  constructor(day: VendorMarketDay) {
    super(`The market day ${day.id()} is over: its customer details can no longer be encrypted`);
  }
}
