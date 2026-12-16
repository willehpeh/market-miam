import { computed, Injectable, Signal, signal } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { ListedOrder, ListedOrderView } from './listed-order';

@Injectable()
export class FakeOrdersFacade implements OrdersFacade {
  private readonly listedAt = signal<Record<string, ListedOrderView[]>>({});
  private readonly failedAt = signal<Record<string, boolean>>({});
  private unreachable = false;
  private readonly heldAt = new Map<string, ListedOrderView[]>();

  today(marketId: string): Signal<ListedOrderView[]> {
    return computed(() => this.listedAt()[marketId] ?? []);
  }

  newOrderCount(marketId: string): Signal<number> {
    return computed(() => (this.listedAt()[marketId] ?? []).filter((order) => new ListedOrder(order).awaitsAnswer()).length);
  }

  failed(marketId: string): Signal<boolean> {
    return computed(() => this.failedAt()[marketId] ?? false);
  }

  goUnreachable(): void {
    this.unreachable = true;
  }

  goReachable(): void {
    this.unreachable = false;
  }

  holding(marketId: string, orders: ListedOrderView[]): void {
    this.heldAt.set(marketId, orders);
  }

  accept(marketId: string, orderId: string): void {
    this.listedAt.update((listedAt) => ({
      ...listedAt,
      [marketId]: (listedAt[marketId] ?? []).map((order) => (order.orderId === orderId ? { ...order, held: 'accept' } : order)),
    }));
  }

  load(marketId: string): void {
    this.failedAt.update((failedAt) => ({ ...failedAt, [marketId]: this.unreachable }));
    if (!this.unreachable) {
      this.listedAt.update((listedAt) => ({ ...listedAt, [marketId]: this.heldAt.get(marketId) ?? [] }));
    }
  }
}
