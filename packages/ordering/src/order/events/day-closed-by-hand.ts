import { DomainEvent } from '@market-miam/event-sourcing';

export type DayClosedByHand = DomainEvent<'DayClosedByHand', {
  vendorId: string;
  marketId: string;
  date: string;
  closedAt: string;
}>
