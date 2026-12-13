import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderAccepted = DomainEvent<'OrderAccepted', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  acceptedAt: string;
}>
