import { Instant } from '@market-miam/common';
import { PaymentAccountObserver } from './payment-account-observer';

export interface Requirements {
  describeTo(observer: PaymentAccountObserver, observedAt: Instant): void;
}

export class InformationDue implements Requirements {
  constructor(private readonly dueBy: string) {}

  describeTo(observer: PaymentAccountObserver, observedAt: Instant): void {
    observer.informationDue(this.dueBy, observedAt);
  }
}

export class NothingDue implements Requirements {
  describeTo(observer: PaymentAccountObserver, observedAt: Instant): void {
    observer.nothingDue(observedAt);
  }
}
