import { DomainEvent } from '@market-miam/event-sourcing';

export type PaymentAccountEnabled = DomainEvent<'PaymentAccountEnabled', {
  enabledAt: string;
}>
