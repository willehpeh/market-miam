import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Ordering } from './ordering';

@Injectable()
export class HttpOrdering implements Ordering {
  private readonly http = inject(HttpClient);

  canTakePayments(subdomain: string): Observable<boolean> {
    return this.http
      .get<{ canTakePayments: boolean }>(`${environment.apiBaseUrl}/api/public/storefront/${subdomain}/ordering`)
      .pipe(map((answer) => answer.canTakePayments));
  }
}
