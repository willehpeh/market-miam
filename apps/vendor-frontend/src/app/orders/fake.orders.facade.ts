import { computed, Injectable, Signal, signal } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { ListedOrderView } from './listed-order';

@Injectable()
export class FakeOrdersFacade implements OrdersFacade {
  private readonly listedAt = signal<Record<string, ListedOrderView[]>>({});
  private readonly unreadAt = signal<Record<string, boolean>>({});
  private unreachable = false;
  private readonly heldAt = new Map<string, ListedOrderView[]>();

  today(marketId: string): Signal<ListedOrderView[]> {
    return computed(() => this.listedAt()[marketId] ?? []);
  }

  failed(marketId: string): Signal<boolean> {
    return computed(() => this.unreadAt()[marketId] ?? false);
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

  load(marketId: string): void {
    this.unreadAt.update((unreadAt) => ({ ...unreadAt, [marketId]: this.unreachable }));
    if (!this.unreachable) {
      this.listedAt.update((listedAt) => ({ ...listedAt, [marketId]: this.heldAt.get(marketId) ?? [] }));
    }
  }
}
