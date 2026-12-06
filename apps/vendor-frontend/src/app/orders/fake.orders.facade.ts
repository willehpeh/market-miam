import { Injectable, signal } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { ListedOrderView } from './listed-order';

@Injectable()
export class FakeOrdersFacade implements OrdersFacade {
  readonly today = signal<ListedOrderView[]>([]);
  loadedFor: string | undefined;

  load(marketId: string): void {
    this.loadedFor = marketId;
  }
}
