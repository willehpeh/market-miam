import { DomainEvent } from '@market-miam/event-sourcing';

export type DisputeLost = DomainEvent<'DisputeLost', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  disputeId: string;
  lostAt: string;
}>
