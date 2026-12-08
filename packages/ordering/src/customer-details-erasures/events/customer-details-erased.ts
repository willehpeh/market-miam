import { DomainEvent } from '@market-miam/event-sourcing';

export type CustomerDetailsErased = DomainEvent<'CustomerDetailsErased', {
  through: string;
}>
