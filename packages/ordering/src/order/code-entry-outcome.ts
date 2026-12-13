import { OrderId } from './order-id';

export type CodeEntryOutcome =
  | { outcome: 'collected'; orderId: OrderId }
  | { outcome: 'already-collected'; orderId: OrderId }
  | { outcome: 'unmatched' };
