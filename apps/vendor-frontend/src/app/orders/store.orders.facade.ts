import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { OrdersFacade } from './orders.facade';
import { LoadTodaysOrders, ordersFeature } from './orders.state';

@Injectable()
export class StoreOrdersFacade implements OrdersFacade {
  private readonly store = inject(Store);

  readonly today = this.store.selectSignal(ordersFeature.selectToday);
  readonly failed = this.store.selectSignal(ordersFeature.selectFailed);

  load(marketId: string): void {
    this.store.dispatch(LoadTodaysOrders({ marketId }));
  }
}
