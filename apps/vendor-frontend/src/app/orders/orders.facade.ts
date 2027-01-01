import { Signal } from '@angular/core';
import { ListedOrderView } from './listed-order';
import { CodeEntry } from './code-entry';
import { OnlineOrdersPauseView } from './online-orders-pause';

export abstract class OrdersFacade {
  abstract today(marketId: string): Signal<ListedOrderView[]>;
  abstract failed(marketId: string): Signal<boolean>;
  abstract newOrderCount(marketId: string): Signal<number>;
  abstract codeEntry(marketId: string): Signal<CodeEntry | undefined>;
  abstract onlineOrdersPause(marketId: string): Signal<OnlineOrdersPauseView>;

  abstract load(marketId: string): void;
  abstract loadOnlineOrdersPause(marketId: string): void;
  abstract accept(marketId: string, orderId: string): void;
  abstract takeBack(orderId: string): void;
  abstract dismiss(orderId: string): void;
  abstract handOverWithoutCode(marketId: string, orderId: string): void;
  abstract enterCode(marketId: string, code: string): void;
  abstract pauseOnlineOrders(marketId: string, minutes?: number): void;
  abstract pauseOnlineOrdersUntilDayEnd(marketId: string): void;
  abstract resumeOnlineOrders(marketId: string): void;
}
