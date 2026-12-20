import { DomainEvent } from '@market-miam/event-sourcing';

export type PaymentAccountRegistrationConfirmed = DomainEvent<'PaymentAccountRegistrationConfirmed', {
  registrationId: string;
  accountId: string;
  confirmedAt: string;
}>
