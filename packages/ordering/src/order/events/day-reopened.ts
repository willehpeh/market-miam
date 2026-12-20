import { DomainEvent } from '@market-miam/event-sourcing';

export type DayReopened = DomainEvent<'DayReopened', {
  marketId: string;
  date: string;
  reopenedAt: string;
}>
