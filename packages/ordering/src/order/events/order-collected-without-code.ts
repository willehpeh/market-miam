import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderCollectedWithoutCode = DomainEvent<'OrderCollectedWithoutCode', {
  orderId: string;
  marketId: string;
  date: string;
  collectedAt: string;
}>
