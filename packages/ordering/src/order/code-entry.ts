import { OrderEnding } from './order-ending';
import { OrderAtTheStall } from './order-at-the-stall';

export type CodeEntry =
  | { outcome: 'collected' | 'already-collected' | OrderEnding; order: OrderAtTheStall }
  | { outcome: 'unmatched' };
