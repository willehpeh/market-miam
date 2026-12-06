import { Injectable, signal } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { ListedOrderView } from './listed-order';

@Injectable()
export class FakeOrdersFacade implements OrdersFacade {
  readonly today = signal<ListedOrderView[]>([]);
  readonly failed = signal(false);
  private unreachable = false;
  private readonly heldAt = new Map<string, ListedOrderView[]>();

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
    this.failed.set(this.unreachable);
    if (!this.unreachable) {
      this.today.set(this.heldAt.get(marketId) ?? []);
    }
  }
}
