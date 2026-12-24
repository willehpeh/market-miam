import { DomainEvent } from '@market-miam/event-sourcing';

export type WrongCodeAlarmTripped = DomainEvent<'WrongCodeAlarmTripped', {
  marketId: string;
  date: string;
  trippedAt: string;
}>
