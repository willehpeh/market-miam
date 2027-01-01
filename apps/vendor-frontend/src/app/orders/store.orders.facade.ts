import { inject, Injectable, Signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { OrdersFacade } from './orders.facade';
import { DelayAnswer, DismissOrder, EnterCode, HandOverWithoutCode, LoadOnlineOrdersPause, LoadTodaysOrders, ordersFeature, PauseOnlineOrders, PauseOnlineOrdersUntilDayEnd, ResumeOnlineOrders, TakeBackAnswer } from './orders.state';
import { ListedOrderView } from './listed-order';
import { CodeEntry } from './code-entry';
import { OnlineOrdersPauseView } from './online-orders-pause';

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

  loadOnlineOrdersPause(marketId: string): void {
    this.store.dispatch(LoadOnlineOrdersPause({ marketId }));
  }

  onlineOrdersPause(marketId: string): Signal<OnlineOrdersPauseView> {
    return this.store.selectSignal(ordersFeature.selectOnlineOrdersPauseOf(marketId));
  }

  pauseOnlineOrders(marketId: string, minutes?: number): void {
    this.store.dispatch(PauseOnlineOrders({ marketId, minutes }));
  }

  pauseOnlineOrdersUntilDayEnd(marketId: string): void {
    this.store.dispatch(PauseOnlineOrdersUntilDayEnd({ marketId }));
  }

  resumeOnlineOrders(marketId: string): void {
    this.store.dispatch(ResumeOnlineOrders({ marketId }));
  }

  accept(marketId: string, orderId: string): void {
    this.store.dispatch(DelayAnswer({ marketId, orderId, answer: 'accept' }));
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
