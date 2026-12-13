import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderCancelled = DomainEvent<'OrderCancelled', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  cancelledAt: string;
}>
