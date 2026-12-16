import { Observable } from 'rxjs';
import { HeldAnswer, ListedOrderView } from './listed-order';

export abstract class Orders {
  abstract today(marketId: string): Observable<ListedOrderView[]>;
  abstract send(marketId: string, orderId: string, answer: HeldAnswer): Observable<void>;
}
