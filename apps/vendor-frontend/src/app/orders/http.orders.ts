import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Orders } from './orders';
import { HeldAnswer, ListedOrderView } from './listed-order';
import { CodeAnswer } from './code-entry';
import { environment } from '../../environments/environment';

@Injectable()
export class HttpOrders implements Orders {
  private readonly http = inject(HttpClient);

  today(marketId: string): Observable<ListedOrderView[]> {
    return this.http.get<ListedOrderView[]>(`${environment.apiBaseUrl}/api/orders/today`, { params: { market: marketId } });
  }

  send(marketId: string, orderId: string, answer: HeldAnswer): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/${orderId}/${answer}`, null);
  }

  enterCode(marketId: string, code: string): Observable<CodeAnswer> {
    return this.http.post<CodeAnswer>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/enter-code`, { code });
  }

  handOverWithoutCode(marketId: string, orderId: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/${orderId}/hand-over-without-code`, null);
  }
}
