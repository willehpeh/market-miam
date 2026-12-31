import { VendorMarketDaySnapshot, OrderId } from '../order';
import { UncollectedOrder } from './uncollected-order';
import { UncollectedOrders } from './uncollected-orders';
import { UncollectedOrdersStore } from './uncollected-orders.store';

export class InMemoryUncollectedOrders implements UncollectedOrders, UncollectedOrdersStore {
  private orders: UncollectedOrder[] = [];

  async add(order: UncollectedOrder): Promise<void> {
    this.orders.push(order);
  }

  async remove(orderId: OrderId): Promise<void> {
    this.orders = this.orders.filter((order) => order.orderId !== orderId.value());
  }

  async days(): Promise<VendorMarketDaySnapshot[]> {
    const days = new Map(this.orders.map(({ vendorId, marketId, date }) => [[vendorId, marketId, date].join('/'), { vendorId, marketId, date }]));
    return [...days.values()];
  }

  async clear(): Promise<void> {
    this.orders = [];
  }
}
