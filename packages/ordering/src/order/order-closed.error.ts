import { DomainError } from '@market-miam/common';
import { OrderEnding } from './order-ending';

export type OrderClosure = 'refused' | 'cancelled' | 'expired' | 'withdrawn' | 'released' | 'unpaid' | 'captured-by-hand' | 'refused-by-closing' | OrderEnding;

export class OrderClosedError extends DomainError {
  override readonly name = 'OrderClosedError';

  constructor(readonly reason: OrderClosure) {
    super(`The order is ${reason}`);
  }
}
