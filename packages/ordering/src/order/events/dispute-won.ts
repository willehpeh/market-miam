import { DomainEvent } from '@market-miam/event-sourcing';

export type DisputeWon = DomainEvent<'DisputeWon', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  disputeId: string;
  wonAt: string;
}>
