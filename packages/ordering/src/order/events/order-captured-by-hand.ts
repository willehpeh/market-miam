import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderCapturedByHand = DomainEvent<'OrderCapturedByHand', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  capturedAt: string;
}>
