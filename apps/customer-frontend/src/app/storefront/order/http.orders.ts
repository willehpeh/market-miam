import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { catchError, EMPTY, map, Observable, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { StorefrontHost } from '../../core/storefront-host';
import { CancelAnswer, FollowedOrder, OrderAddress, Orders } from './order';

@Injectable()
export class HttpOrders implements Orders {
  private readonly http = inject(HttpClient);
  private readonly subdomain = inject(StorefrontHost).subdomain;

  at(address: OrderAddress): Observable<FollowedOrder> {
    return this.atTheStorefront((storefront) =>
      this.http.get<FollowedOrder>(this.addressOf(storefront, address)).pipe(
        catchError((response: HttpErrorResponse) =>
          response.status === HttpStatusCode.NotFound ? of({ state: 'not-yet-known' } as const) : throwError(() => response),
        ),
      ),
    );
  }

  cancel(address: OrderAddress): Observable<CancelAnswer> {
    return this.atTheStorefront((storefront) =>
      this.http.post<void>(`${this.addressOf(storefront, address)}/cancel`, null).pipe(
        map((): CancelAnswer => 'cancelled'),
        catchError((response: HttpErrorResponse) =>
          response.status === HttpStatusCode.Conflict ? of<CancelAnswer>('too-late') : throwError(() => response),
        ),
      ),
    );
  }

  private atTheStorefront<T>(ask: (storefront: string) => Observable<T>): Observable<T> {
    return this.subdomain ? ask(this.subdomain) : EMPTY;
  }

  private addressOf(storefront: string, { marketId, date, orderId }: OrderAddress): string {
    return `${environment.apiBaseUrl}/api/public/storefront/${storefront}/orders/${marketId}/${date}/${orderId}`;
  }
}
