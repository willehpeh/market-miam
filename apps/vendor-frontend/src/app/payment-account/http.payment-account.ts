import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PaymentAccount, PaymentAccountView } from './payment-account';
import { environment } from '../../environments/environment';

@Injectable()
export class HttpPaymentAccount implements PaymentAccount {
  private readonly http = inject(HttpClient);

  view(): Observable<PaymentAccountView> {
    return this.http.get<PaymentAccountView>(`${environment.apiBaseUrl}/api/payment-account`);
  }
}
