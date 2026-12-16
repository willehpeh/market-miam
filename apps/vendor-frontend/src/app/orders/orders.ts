import { Observable } from 'rxjs';
import { ListedOrderView } from './listed-order';

export abstract class Orders {
  abstract today(marketId: string): Observable<ListedOrderView[]>;
  abstract accept(marketId: string, orderId: string): Observable<void>;
  abstract refuse(marketId: string, orderId: string): Observable<void>;
}
