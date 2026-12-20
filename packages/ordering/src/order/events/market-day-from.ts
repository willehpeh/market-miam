import { MarketDaySnapshot, VendorMarketDay } from '../vendor-market-day';

export function marketDayFrom({ marketId, date }: MarketDaySnapshot, vendorId: string): VendorMarketDay {
  return VendorMarketDay.from({ vendorId, marketId, date });
}
