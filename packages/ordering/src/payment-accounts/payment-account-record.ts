import { Instant } from '@market-miam/common';

export interface PaymentAccountRecord {
  enableCardPayments(observedAt: Instant): void;
  disableCardPayments(observedAt: Instant): void;
  openIssue(informationDueBy: string, observedAt: Instant): void;
  resolveIssue(observedAt: Instant): void;
}
