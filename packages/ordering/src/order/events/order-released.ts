import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderReleased = DomainEvent<'OrderReleased', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  releasedAt: string;
}>
