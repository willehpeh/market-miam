import { inject, Injectable, Signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { OrdersFacade } from './orders.facade';
import { DismissOrder, HandOverWithoutCode, HoldAnswer, LoadTodaysOrders, ordersFeature, TakeBackAnswer } from './orders.state';
import { ListedOrderView } from './listed-order';

@Injectable()
export class StoreOrdersFacade implements OrdersFacade {
  private readonly store = inject(Store);

  today(marketId: string): Signal<ListedOrderView[]> {
    return this.store.selectSignal(ordersFeature.selectTodayOf(marketId));
  }

  newOrderCount(marketId: string): Signal<number> {
    return this.store.selectSignal(ordersFeature.selectNewOrderCountOf(marketId));
  }

  failed(marketId: string): Signal<boolean> {
    return this.store.selectSignal(ordersFeature.selectFailureOf(marketId));
  }

  load(marketId: string): void {
    this.store.dispatch(LoadTodaysOrders({ marketId }));
  }

  accept(marketId: string, orderId: string): void {
    this.store.dispatch(HoldAnswer({ marketId, orderId, answer: 'accept' }));
  }

  refuse(marketId: string, orderId: string): void {
    this.store.dispatch(HoldAnswer({ marketId, orderId, answer: 'refuse' }));
  }

  dismiss(orderId: string): void {
    this.store.dispatch(DismissOrder({ orderId }));
  }

  handOverWithoutCode(marketId: string, orderId: string): void {
    this.store.dispatch(HandOverWithoutCode({ marketId, orderId }));
  }

  takeBack(orderId: string): void {
    this.store.dispatch(TakeBackAnswer({ orderId }));
  }
}
