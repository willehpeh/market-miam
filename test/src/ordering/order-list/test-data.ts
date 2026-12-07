import { ListedOrder, VendorMarketDay } from '@market-miam/ordering';

export const vendorMarketDay = (vendorId: string, marketId: string, date: string): VendorMarketDay =>
  VendorMarketDay.from({ vendorId, marketId, date });

export const listedOrder = (number: number): ListedOrder => ({
  number,
  lines: [{ name: 'Dish', quantity: 1 }],
  total: 1250,
  receivedAt: '10:00',
  status: 'awaiting-answer',
});
