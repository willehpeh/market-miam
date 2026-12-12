import { Instant } from '@market-miam/common';

export interface PaymentAccountObserver {
  cardPaymentsEnabled(observedAt: Instant): void;
  cardPaymentsDisabled(observedAt: Instant): void;
  informationDue(dueBy: string, observedAt: Instant): void;
  nothingDue(observedAt: Instant): void;
  detailsAwaited(observedAt: Instant): void;
  detailsProvided(observedAt: Instant): void;
}
