import { DomainEvent } from '@market-miam/event-sourcing';

export type VariantMarkedAsSoldOut = DomainEvent<'VariantMarkedAsSoldOut', {
  itemId: string,
  variantId: string,
  marketId: string,
  date: string,
  time: string,
  soldOutAt?: string
}>
