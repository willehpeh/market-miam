import { Injectable, signal } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { ListedOrderView } from './listed-order';

@Injectable()
export class FakeOrdersFacade implements OrdersFacade {
  readonly today = signal<ListedOrderView[]>([]);
  private readonly heldAt = new Map<string, ListedOrderView[]>();

  goUnreachable(): void {}

  holding(marketId: string, orders: ListedOrderView[]): void {
    this.heldAt.set(marketId, orders);
  }

  load(marketId: string): void {
    this.today.set(this.heldAt.get(marketId) ?? []);
  }
}
