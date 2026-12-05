import { ListedOrder } from './listed-order';
import { OrderListViews } from './order-list-views';
import { OrderListViewStore } from './order-list-view.store';

export class InMemoryOrderListViews implements OrderListViews, OrderListViewStore {
  private readonly marketDays = new Map<string, ListedOrder[]>();

  async forMarketDay(vendorId: string, marketId: string, date: string): Promise<ListedOrder[]> {
    return this.marketDays.get(this.keyOf(vendorId, marketId, date)) ?? [];
  }

  async add(vendorId: string, marketId: string, date: string, order: ListedOrder): Promise<void> {
    const key = this.keyOf(vendorId, marketId, date);
    this.marketDays.set(key, [...(this.marketDays.get(key) ?? []), order]);
  }

  async clear(): Promise<void> {
    this.marketDays.clear();
  }

  private keyOf(vendorId: string, marketId: string, date: string): string {
    return [vendorId, marketId, date].join('/');
  }
}
