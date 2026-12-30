import { DomainEvent } from '@market-miam/event-sourcing';
import { SoldOutSnapshot } from '../sold-out';

export type OrderRefusedForSoldOutDish = DomainEvent<'OrderRefusedForSoldOutDish', {
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  soldOut: SoldOutSnapshot;
  refusedAt: string;
}>
