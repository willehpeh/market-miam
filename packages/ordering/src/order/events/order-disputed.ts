import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderDisputed = DomainEvent<'OrderDisputed', {
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  disputedAt: string;
}>
