import { DomainEvent } from '@market-miam/event-sourcing';

export type PaymentDisputed = DomainEvent<'PaymentDisputed', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  disputeId: string;
  amount: number;
  disputedAt: string;
}>
