import { Instant } from '@market-miam/common';
import { PaymentAccountObserver } from './payment-account-observer';

export interface CardPayments {
  describeTo(observer: PaymentAccountObserver, observedAt: Instant): void;
}

export class CardPaymentsEnabled implements CardPayments {
  describeTo(observer: PaymentAccountObserver, observedAt: Instant): void {
    observer.cardPaymentsEnabled(observedAt);
  }
}

export class CardPaymentsDisabled implements CardPayments {
  describeTo(observer: PaymentAccountObserver, observedAt: Instant): void {
    observer.cardPaymentsDisabled(observedAt);
  }
}
