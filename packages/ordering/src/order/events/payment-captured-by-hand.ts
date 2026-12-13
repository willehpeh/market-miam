import { DomainEvent } from '@market-miam/event-sourcing';

export type PaymentCapturedByHand = DomainEvent<'PaymentCapturedByHand', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  capturedAt: string;
}>
