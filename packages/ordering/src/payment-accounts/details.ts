import { Instant } from '@market-miam/common';
import { PaymentAccountObserver } from './payment-account-observer';

export interface Details {
  describeTo(observer: PaymentAccountObserver, observedAt: Instant): void;
}

export class DetailsAwaited implements Details {
  describeTo(observer: PaymentAccountObserver, observedAt: Instant): void {
    observer.detailsAwaited(observedAt);
  }
}
