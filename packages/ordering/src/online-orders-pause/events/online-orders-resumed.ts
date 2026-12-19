import { DomainEvent } from '@market-miam/event-sourcing';

export type OnlineOrdersResumed = DomainEvent<'OnlineOrdersResumed', {
  marketId: string;
  date: string;
  resumedAt: string;
}>;
