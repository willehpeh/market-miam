import { DomainEvent } from '@market-miam/event-sourcing';

export type PaymentTaken = DomainEvent<'PaymentTaken', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  code: string;
  amount: number;
  takenAt: string;
}>
