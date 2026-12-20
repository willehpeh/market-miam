import { DomainEvent } from '@market-miam/event-sourcing';

export type UnmatchedCodeEntered = DomainEvent<'UnmatchedCodeEntered', {
  marketId: string;
  date: string;
  enteredAt: string;
}>
