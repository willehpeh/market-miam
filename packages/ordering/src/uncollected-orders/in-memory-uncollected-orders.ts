import { VendorMarketDay } from '../order';
import { UncollectedOrder } from './uncollected-order';
import { UncollectedOrders } from './uncollected-orders';

export class InMemoryUncollectedOrders implements UncollectedOrders {
  private orders: UncollectedOrder[] = [];

  async add(order: UncollectedOrder): Promise<void> {
    this.orders.push(order);
  }

  async days(): Promise<VendorMarketDay[]> {
    return this.orders.map(({ vendorId, marketId, date }) => VendorMarketDay.from({ vendorId, marketId, date }));
  }
}
