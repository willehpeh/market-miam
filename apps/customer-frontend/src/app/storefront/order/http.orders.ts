import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { catchError, Observable, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { FollowedOrder, OrderAddress, Orders } from './order';

@Injectable()
export class HttpOrders implements Orders {
  private readonly http = inject(HttpClient);

  at(subdomain: string, { marketId, date, orderId }: OrderAddress): Observable<FollowedOrder> {
    return this.http
      .get<FollowedOrder>(`${environment.apiBaseUrl}/api/public/storefront/${subdomain}/orders/${marketId}/${date}/${orderId}`)
      .pipe(
        catchError((response: HttpErrorResponse) =>
          response.status === HttpStatusCode.NotFound ? of({ state: 'not-yet-known' } as const) : throwError(() => response),
        ),
      );
  }
}
