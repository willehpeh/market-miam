import { DomainEvent } from '@market-miam/event-sourcing';

export type MarketDayMenuSet = DomainEvent<'MarketDayMenuSet', {
  itemIds: string[],
  leftOffVariantIds?: Record<string, string[]>,
  marketId: string,
  date: string
}>
