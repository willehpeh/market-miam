import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderForfeitedByVendor = DomainEvent<'OrderForfeitedByVendor', {
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  forfeitedAt: string;
}>
