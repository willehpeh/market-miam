import { DomainEvent } from '@market-miam/event-sourcing';
import { OrderLineSnapshot } from '../order-line';

export type OrderPlaced = DomainEvent<'OrderPlaced', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  lines: OrderLineSnapshot[];
  number: number;
  paymentId: string;
  accountId: string;
  acceptedTermsOfSale: string;
  customerName?: string;
  customerEmail: string;
  placedAt: string;
  answerBy: string;
}>
