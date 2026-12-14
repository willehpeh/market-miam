import { DomainEvent } from '@market-miam/event-sourcing';

export type PaymentRefunded = DomainEvent<'PaymentRefunded', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  refundId: string;
  amount: number;
  refundedAt: string;
}>
