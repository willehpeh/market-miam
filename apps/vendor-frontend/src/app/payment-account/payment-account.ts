import { Observable } from 'rxjs';

export type RegistrationStatus = 'not-started' | 'started' | 'failed' | 'confirmed';

export interface PaymentAccountView {
  canTakePayments: boolean;
  registration: RegistrationStatus;
}

export abstract class PaymentAccount {
  abstract view(): Observable<PaymentAccountView>;
}
