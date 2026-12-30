import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderRefusedForSoldOutDish = DomainEvent<'OrderRefusedForSoldOutDish', {
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  soldOut: { dishId: string; name: string };
  refusedAt: string;
}>
