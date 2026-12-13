import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderCollectedWithoutCode = DomainEvent<'OrderCollectedWithoutCode', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  collectedAt: string;
}>
