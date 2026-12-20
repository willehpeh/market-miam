import { DomainEvent } from '@market-miam/event-sourcing';

export type OrderWithdrawn = DomainEvent<'OrderWithdrawn', {
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  withdrawnAt: string;
}>
