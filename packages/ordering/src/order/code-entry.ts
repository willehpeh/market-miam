import { OrderId } from './order-id';
import { OrderEnding } from './order-ending';
import { OrderAtTheStall } from './order-at-the-stall';

export type CodeEntry =
  | { outcome: 'collected'; order: OrderAtTheStall }
  | { outcome: 'already-collected'; orderId: OrderId }
  | { outcome: OrderEnding; orderId: OrderId }
  | { outcome: 'unmatched' };
