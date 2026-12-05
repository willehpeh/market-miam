import { ListedOrder } from './listed-order';

export abstract class OrderListViews {
  abstract forMarketDay(vendorId: string, marketId: string, date: string): Promise<ListedOrder[]>;
}
