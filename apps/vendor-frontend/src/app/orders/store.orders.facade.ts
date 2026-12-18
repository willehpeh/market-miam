import { inject, Injectable, Signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { OrdersFacade } from './orders.facade';
import { DismissOrder, EnterCode, HandOverWithoutCode, HoldAnswer, LoadTodaysOrders, ordersFeature, TakeBackAnswer } from './orders.state';
import { ListedOrderView } from './listed-order';
import { CodeEntry } from './code-entry';

@Injectable()
export class StoreOrdersFacade implements OrdersFacade {
  private readonly store = inject(Store);

  today(marketId: string): Signal<ListedOrderView[]> {
    return this.store.selectSignal(ordersFeature.selectTodayOf(marketId));
  }

  newOrderCount(marketId: string): Signal<number> {
    return this.store.selectSignal(ordersFeature.selectNewOrderCountOf(marketId));
  }

  codeEntry(marketId: string): Signal<CodeEntry | undefined> {
    return this.store.selectSignal(ordersFeature.selectCodeEntryOf(marketId));
  }

  enterCode(marketId: string, code: string): void {
    this.store.dispatch(EnterCode({ marketId, code }));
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
