import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Checkout, Ordering } from './ordering';

@Injectable()
export class HttpOrdering implements Ordering {
  private readonly http = inject(HttpClient);

  canTakePayments(subdomain: string): Observable<boolean> {
    return this.http
      .get<{ canTakePayments: boolean }>(`${environment.apiBaseUrl}/api/public/storefront/${subdomain}/ordering`)
      .pipe(map((answer) => answer.canTakePayments));
  }

  checkOut(subdomain: string, checkout: Checkout): Observable<string> {
    return this.http
      .post<{ url: string }>(`${environment.apiBaseUrl}/api/public/storefront/${subdomain}/checkout`, checkout)
      .pipe(map((answer) => answer.url));
  }
}
