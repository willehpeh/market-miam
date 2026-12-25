import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { catchError, map, Observable, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Checkout, CheckoutFailure, Ordering, UnsentCause } from './ordering';

function unsentCauseOf(status: number): UnsentCause {
  if (status === HttpStatusCode.ServiceUnavailable) {
    return 'payments-unavailable';
  }
  return status >= HttpStatusCode.InternalServerError ? 'server-fault' : 'no-answer';
}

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
      .pipe(
        map((answer) => answer.url),
        catchError((response: HttpErrorResponse) =>
          throwError(() => CheckoutFailure.answered(response.error?.refused ?? null, unsentCauseOf(response.status))),
        ),
      );
  }
}
