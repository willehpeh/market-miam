import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderRefusedByClosing = DomainEvent<'OrderRefusedByClosing', {
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  refusedAt: string;
}>
