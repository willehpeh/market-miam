import { Injectable, Signal, signal } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { ListedOrderView } from './listed-order';

@Injectable()
export class FakeOrdersFacade implements OrdersFacade {
  private readonly listed = signal<ListedOrderView[]>([]);
  private readonly unread = signal(false);
  private unreachable = false;
  private readonly heldAt = new Map<string, ListedOrderView[]>();

  today(_marketId: string): Signal<ListedOrderView[]> {
    return this.listed;
  }

  failed(_marketId: string): Signal<boolean> {
    return this.unread;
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
    this.unread.set(this.unreachable);
    if (!this.unreachable) {
      this.listed.set(this.heldAt.get(marketId) ?? []);
    }
  }
}
