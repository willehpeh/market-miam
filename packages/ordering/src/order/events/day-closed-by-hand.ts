import { DomainEvent } from '@market-miam/event-sourcing';

export type DayClosedByHand = DomainEvent<'DayClosedByHand', {
  marketId: string;
  date: string;
  closedAt: string;
}>
