import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Orders } from './orders';
import { ListedOrderView, UnsentAnswer } from './listed-order';
import { CodeAnswer } from './code-entry';
import { OnlineOrdersPauseView } from './online-orders-pause';
import { environment } from '../../environments/environment';

@Injectable()
export class HttpOrders implements Orders {
  private readonly http = inject(HttpClient);

  today(marketId: string): Observable<ListedOrderView[]> {
    return this.http.get<ListedOrderView[]>(`${environment.apiBaseUrl}/api/orders/today`, { params: { market: marketId } });
  }

  send(marketId: string, orderId: string, answer: UnsentAnswer): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/${orderId}/${answer}`, null);
  }

  enterCode(marketId: string, code: string): Observable<CodeAnswer> {
    return this.http.post<CodeAnswer>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/enter-code`, { code });
  }

  handOverWithoutCode(marketId: string, orderId: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/${orderId}/hand-over-without-code`, null);
  }

  onlineOrdersPause(marketId: string): Observable<OnlineOrdersPauseView> {
    return this.http.get<OnlineOrdersPauseView>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/pause`);
  }

  pauseOnlineOrders(marketId: string, minutes?: number): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/pause`, { minutes });
  }

  pauseOnlineOrdersUntilDayEnd(marketId: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/pause`, { until: 'day-end' });
  }

  resumeOnlineOrders(marketId: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/resume`, {});
  }
}
