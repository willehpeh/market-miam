import { VendorMarketDay } from '../order';
import { UncollectedOrder } from './uncollected-order';
import { UncollectedOrders } from './uncollected-orders';
import { UncollectedOrdersStore } from './uncollected-orders.store';

export class InMemoryUncollectedOrders implements UncollectedOrders, UncollectedOrdersStore {
  private orders: UncollectedOrder[] = [];

  async add(order: UncollectedOrder): Promise<void> {
    this.orders.push(order);
  }

  async remove(orderId: string): Promise<void> {
    this.orders = this.orders.filter((order) => order.orderId !== orderId);
  }

  async days(): Promise<VendorMarketDay[]> {
    const days = new Map(this.orders.map(({ vendorId, marketId, date }) => {
      const day = VendorMarketDay.from({ vendorId, marketId, date });
      return [day.id(), day];
    }));
    return [...days.values()];
  }

  async clear(): Promise<void> {
    this.orders = [];
  }
}
