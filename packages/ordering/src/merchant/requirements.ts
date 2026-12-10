import { Instant } from '@market-miam/common';
import { PaymentAccountRecord } from './payment-account-record';

export interface Requirements {
  recordOn(record: PaymentAccountRecord, observedAt: Instant): void;
}

export class InformationDue implements Requirements {
  constructor(private readonly dueBy: string) {}

  recordOn(record: PaymentAccountRecord, observedAt: Instant): void {
    record.openIssue(this.dueBy, observedAt);
  }
}

export class NothingDue implements Requirements {
  recordOn(record: PaymentAccountRecord, observedAt: Instant): void {
    record.resolveIssue(observedAt);
  }
}
