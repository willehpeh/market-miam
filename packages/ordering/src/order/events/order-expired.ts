import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderExpired = DomainEvent<'OrderExpired', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  expiredAt: string;
}>
