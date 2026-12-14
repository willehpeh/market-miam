import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderRefundedInFull = DomainEvent<'OrderRefundedInFull', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  refundedAt: string;
}>
