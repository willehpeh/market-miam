import { DomainEvent } from '@market-miam/event-sourcing';

export type PaymentAccountRegistrationFailed = DomainEvent<'PaymentAccountRegistrationFailed', {
  registrationId: string;
  failedAt: string;
}>
