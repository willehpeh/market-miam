import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderCancelled = DomainEvent<'OrderCancelled', {
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  cancelledAt: string;
}>
