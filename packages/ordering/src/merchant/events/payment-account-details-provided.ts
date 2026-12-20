import { DomainEvent } from '@market-miam/event-sourcing';

export type PaymentAccountDetailsProvided = DomainEvent<'PaymentAccountDetailsProvided', {
  providedAt: string;
}>
