import { DomainEvent } from '@market-miam/event-sourcing';

export type PaymentAccountRegistrationStarted = DomainEvent<'PaymentAccountRegistrationStarted', {
  registrationId: string;
  accountToken: string;
  startedAt: string;
}>
