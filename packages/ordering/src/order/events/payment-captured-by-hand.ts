import { DomainEvent } from '@market-miam/event-sourcing';

export type PaymentCapturedByHand = DomainEvent<'PaymentCapturedByHand', {
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  amount: number;
  capturedAt: string;
}>
