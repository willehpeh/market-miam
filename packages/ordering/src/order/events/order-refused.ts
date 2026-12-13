import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderRefused = DomainEvent<'OrderRefused', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  refusedAt: string;
}>
