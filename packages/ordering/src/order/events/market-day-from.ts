import { VendorMarketDay } from '../vendor-market-day';

export function marketDayFrom({ marketId, date }: { marketId: string; date: string }, vendorId: string): VendorMarketDay {
  return VendorMarketDay.from({ vendorId, marketId, date });
}
