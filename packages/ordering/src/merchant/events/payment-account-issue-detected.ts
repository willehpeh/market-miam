import { DomainEvent } from '@market-miam/event-sourcing';

export type PaymentAccountIssueDetected = DomainEvent<'PaymentAccountIssueDetected', {
  informationDueBy: string;
  detectedAt: string;
}>
