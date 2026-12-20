import { DomainEvent } from '@market-miam/event-sourcing';

export type PaymentAccountDetailsAwaited = DomainEvent<'PaymentAccountDetailsAwaited', {
  awaitedAt: string;
}>
