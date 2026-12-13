import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderCollected = DomainEvent<'OrderCollected', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  collectedAt: string;
}>
