import { DomainEvent } from '@market-miam/event-sourcing';
import { OrderLineSnapshot } from '../order-line';
import { RefusalReason } from '../refusal-reason';

export type OrderRefused = DomainEvent<'OrderRefused', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  lines: OrderLineSnapshot[];
  paymentId: string;
  accountId: string;
  reason: RefusalReason;
  refusedAt: string;
}>
