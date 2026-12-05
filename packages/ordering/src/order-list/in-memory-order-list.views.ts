import { VendorMarketDay } from '../order';
import { ListedOrder } from './listed-order';
import { OrderListViews } from './order-list-views';
import { OrderListViewStore } from './order-list-view.store';

export class InMemoryOrderListViews implements OrderListViews, OrderListViewStore {
  private readonly marketDays = new Map<string, ListedOrder[]>();

  async forMarketDay(day: VendorMarketDay): Promise<ListedOrder[]> {
    return this.marketDays.get(this.keyOf(day)) ?? [];
  }

  async add(day: VendorMarketDay, order: ListedOrder): Promise<void> {
    const key = this.keyOf(day);
    this.marketDays.set(key, [...(this.marketDays.get(key) ?? []), order].sort((a, b) => a.number - b.number));
  }

  async clear(): Promise<void> {
    this.marketDays.clear();
  }

  private keyOf(day: VendorMarketDay): string {
    const { vendorId, marketId, date } = day.value();
    return [vendorId, marketId, date].join('/');
  }
}
