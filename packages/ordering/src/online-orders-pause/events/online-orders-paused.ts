import { DomainEvent } from '@market-miam/event-sourcing';

export type OnlineOrdersPaused = DomainEvent<'OnlineOrdersPaused', {
  marketId: string;
  date: string;
  pausedAt: string;
  until?: string;
}>
