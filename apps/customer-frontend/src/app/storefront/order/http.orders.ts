import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { FollowedOrder, OrderAddress, Orders } from './order';

@Injectable()
export class HttpOrders implements Orders {
  private readonly http = inject(HttpClient);

  at(subdomain: string, { marketId, date, orderId }: OrderAddress): Observable<FollowedOrder> {
    return this.http.get<FollowedOrder>(`${environment.apiBaseUrl}/api/public/storefront/${subdomain}/orders/${marketId}/${date}/${orderId}`);
  }
}
