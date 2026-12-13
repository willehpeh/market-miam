import { DomainEvent } from '@market-miam/event-sourcing';

export type HoldReleased = DomainEvent<'HoldReleased', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  releasedAt: string;
}>
