import { LocalDate } from '@market-miam/common';
import { ListedOrder, VendorMarketDay } from '@market-miam/ordering';
import { MarketId, VendorId } from '@market-miam/shared-kernel';

export const vendorMarketDay = (vendorId: string, marketId: string, date: string): VendorMarketDay =>
  new VendorMarketDay(new VendorId(vendorId), new MarketId(marketId), new LocalDate(date));

export const listedOrder = (number: number): ListedOrder => ({
  number,
  lines: [{ dishId: 'dish-id', name: 'Dish', quantity: 1, unitPrice: 1250 }],
  receivedAt: '2026-11-21T09:00:00.000Z',
  status: 'awaiting-answer',
});
