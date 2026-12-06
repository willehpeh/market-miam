import { inject, Injectable, Signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { OrdersFacade } from './orders.facade';
import { LoadTodaysOrders, ordersFeature } from './orders.state';
import { ListedOrderView } from './listed-order';

@Injectable()
export class StoreOrdersFacade implements OrdersFacade {
  private readonly store = inject(Store);

  private readonly listed = this.store.selectSignal(ordersFeature.selectToday);
  private readonly unread = this.store.selectSignal(ordersFeature.selectFailed);

  today(_marketId: string): Signal<ListedOrderView[]> {
    return this.listed;
  }

  failed(_marketId: string): Signal<boolean> {
    return this.unread;
  }

  load(marketId: string): void {
    this.store.dispatch(LoadTodaysOrders({ marketId }));
  }
}
