import { Observable } from 'rxjs';
import { ListedOrderView, UnsentAnswer } from './listed-order';
import { CodeAnswer } from './code-entry';
import { OnlineOrdersPauseView } from './online-orders-pause';

export abstract class Orders {
  abstract today(marketId: string): Observable<ListedOrderView[]>;
  abstract send(marketId: string, orderId: string, answer: UnsentAnswer): Observable<void>;
  abstract handOverWithoutCode(marketId: string, orderId: string): Observable<void>;
  abstract enterCode(marketId: string, code: string): Observable<CodeAnswer>;
  abstract onlineOrdersPause(marketId: string): Observable<OnlineOrdersPauseView>;
  abstract pauseOnlineOrders(marketId: string, minutes?: number): Observable<void>;
  abstract pauseOnlineOrdersUntilDayEnd(marketId: string): Observable<void>;
  abstract resumeOnlineOrders(marketId: string): Observable<void>;
}
