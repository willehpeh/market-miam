import { DomainEvent } from '@market-miam/event-sourcing';

export type CaptureRefused = DomainEvent<'CaptureRefused', {
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  refusedAt: string;
}>
