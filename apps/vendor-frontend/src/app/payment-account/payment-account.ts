import { Observable } from 'rxjs';

export interface PaymentAccountView {
  canTakePayments: boolean;
}

export abstract class PaymentAccount {
  abstract view(): Observable<PaymentAccountView>;
}
