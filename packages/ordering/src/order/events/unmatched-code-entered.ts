import { DomainEvent } from '@market-miam/event-sourcing';

export type UnmatchedCodeEntered = DomainEvent<'UnmatchedCodeEntered', {
  vendorId: string;
  marketId: string;
  date: string;
  enteredAt: string;
}>
