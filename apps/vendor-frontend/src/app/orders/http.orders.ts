import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Orders } from './orders';
import { ListedOrderView } from './listed-order';
import { environment } from '../../environments/environment';

@Injectable()
export class HttpOrders implements Orders {
  private readonly http = inject(HttpClient);

  today(marketId: string): Observable<ListedOrderView[]> {
    return this.http.get<ListedOrderView[]>(`${environment.apiBaseUrl}/api/orders/today`, { params: { market: marketId } });
  }

  accept(marketId: string, orderId: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/${orderId}/accept`, null);
  }

  refuse(marketId: string, orderId: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/${orderId}/refuse`, null);
  }
}
