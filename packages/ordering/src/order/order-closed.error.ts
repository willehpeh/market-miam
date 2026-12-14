import { DomainError } from '@market-miam/common';

export type OrderClosure = 'refused' | 'cancelled' | 'expired' | 'withdrawn' | 'released' | 'captured-by-hand' | 'refused-by-closing' | 'forfeited' | 'refunded' | 'disputed';

export class OrderClosedError extends DomainError {
  override readonly name = 'OrderClosedError';

  constructor(readonly reason: OrderClosure) {
    super(`The order is ${reason}`);
  }
}
