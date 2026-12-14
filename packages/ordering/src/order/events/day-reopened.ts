import { DomainEvent } from '@market-miam/event-sourcing';

export type DayReopened = DomainEvent<'DayReopened', {
  vendorId: string;
  marketId: string;
  date: string;
  reopenedAt: string;
}>
