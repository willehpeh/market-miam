import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderNotCollected = DomainEvent<'OrderNotCollected', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  notCollectedAt: string;
}>
