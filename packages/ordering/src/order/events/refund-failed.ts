import { DomainEvent } from '@market-miam/event-sourcing';

export type RefundFailed = DomainEvent<'RefundFailed', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  refundId: string;
  amount: number;
  failedAt: string;
}>
