import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderDisputed = DomainEvent<'OrderDisputed', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  disputedAt: string;
}>
