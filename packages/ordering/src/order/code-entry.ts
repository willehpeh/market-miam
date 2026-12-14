import { OrderId } from './order-id';
import { OrderEnding } from './order-ending';

export type CodeEntry =
  | { outcome: 'collected'; orderId: OrderId }
  | { outcome: 'already-collected'; orderId: OrderId }
  | { outcome: OrderEnding; orderId: OrderId }
  | { outcome: 'unmatched' };
