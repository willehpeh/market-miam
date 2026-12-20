import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderNotCollected = DomainEvent<'OrderNotCollected', {
  orderId: string;
  marketId: string;
  date: string;
  notCollectedAt: string;
}>
