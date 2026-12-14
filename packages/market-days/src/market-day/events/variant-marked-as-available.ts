import { DomainEvent } from '@market-miam/event-sourcing';

export type VariantMarkedAsAvailable = DomainEvent<'VariantMarkedAsAvailable', {
  itemId: string,
  variantId: string,
  marketId: string,
  date: string,
  time: string
}>
