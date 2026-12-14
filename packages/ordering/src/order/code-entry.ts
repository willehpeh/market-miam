import { OrderId } from './order-id';

export type CodeEntry =
  | { outcome: 'collected'; orderId: OrderId }
  | { outcome: 'already-collected'; orderId: OrderId }
  | { outcome: 'forfeited'; orderId: OrderId }
  | { outcome: 'refunded'; orderId: OrderId }
  | { outcome: 'disputed'; orderId: OrderId }
  | { outcome: 'unmatched' };
