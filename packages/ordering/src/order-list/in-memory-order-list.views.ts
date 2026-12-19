import { LocalDate } from '@market-miam/common';
import { OrderId, OrderState, VendorMarketDay } from '../order';
import { ListedOrder, ListedOrderTimes } from './listed-order';
import { OrderListViews } from './order-list-views';
import { OrderListViewStore } from './order-list-view.store';

export class InMemoryOrderListViews implements OrderListViews, OrderListViewStore {
  private readonly marketDays = new Map<string, { day: VendorMarketDay; orders: ListedOrder[] }>();

  async forMarketDay(day: VendorMarketDay): Promise<ListedOrder[]> {
    return this.marketDays.get(day.id())?.orders ?? [];
  }

  async add(day: VendorMarketDay, order: ListedOrder): Promise<void> {
    const orders = [...(await this.forMarketDay(day)), order].sort((a, b) => a.number - b.number);
    this.marketDays.set(day.id(), { day, orders });
  }

  async changeState(orderId: OrderId, state: OrderState, times: ListedOrderTimes = {}): Promise<void> {
    for (const [id, { day, orders }] of this.marketDays) {
      this.marketDays.set(id, { day, orders: orders.map((order) => (order.orderId === orderId.value() ? { ...order, ...times, state } : order)) });
    }
  }

  async eraseCustomerNamesThrough(date: LocalDate): Promise<void> {
    const after = date.plusDays(1);
    for (const [id, { day, orders }] of this.marketDays) {
      if (day.isBefore(after)) {
        this.marketDays.set(id, { day, orders: orders.map((order) => ({ ...order, customerName: undefined })) });
      }
    }
  }

  async clear(): Promise<void> {
    this.marketDays.clear();
  }
}
