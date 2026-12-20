import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderCollected = DomainEvent<'OrderCollected', {
  orderId: string;
  marketId: string;
  date: string;
  collectedAt: string;
}>
