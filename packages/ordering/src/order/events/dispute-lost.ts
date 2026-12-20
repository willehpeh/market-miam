import { DomainEvent } from '@market-miam/event-sourcing';

export type DisputeLost = DomainEvent<'DisputeLost', {
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  disputeId: string;
  lostAt: string;
}>
