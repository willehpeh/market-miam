import { inject, Injectable, Signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { OrdersFacade } from './orders.facade';
import { LoadTodaysOrders, ordersFeature } from './orders.state';
import { ListedOrderView } from './listed-order';

@Injectable()
export class StoreOrdersFacade implements OrdersFacade {
  private readonly store = inject(Store);

  today(marketId: string): Signal<ListedOrderView[]> {
    return this.store.selectSignal(ordersFeature.selectTodayAt(marketId));
  }

  failed(marketId: string): Signal<boolean> {
    return this.store.selectSignal(ordersFeature.selectUnreadAt(marketId));
  }

  load(marketId: string): void {
    this.store.dispatch(LoadTodaysOrders({ marketId }));
  }
}
