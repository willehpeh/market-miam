import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderLeftUnpaid = DomainEvent<'OrderLeftUnpaid', {
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  leftUnpaidAt: string;
}>
