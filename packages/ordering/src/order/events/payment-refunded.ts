import { DomainEvent } from '@market-miam/event-sourcing';

export type PaymentRefunded = DomainEvent<'PaymentRefunded', {
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  refundId: string;
  amount: number;
  refundedAt: string;
}>
