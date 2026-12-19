import { DomainEvent } from '@market-miam/event-sourcing';
import { OrderLineSnapshot } from '../order-line';
import { RefusalReason } from '../refusal-reason';

export type OrderNotPlaced = DomainEvent<'OrderNotPlaced', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  lines: OrderLineSnapshot[];
  paymentId: string;
  accountId: string;
  reason: RefusalReason;
  customerEmail?: string;
  notPlacedAt: string;
}>
