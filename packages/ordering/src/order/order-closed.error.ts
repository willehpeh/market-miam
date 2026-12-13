import { DomainError } from '@market-miam/common';

export type OrderClosure = 'refused' | 'cancelled' | 'expired' | 'withdrawn' | 'released' | 'captured-by-hand';

export class OrderClosedError extends DomainError {
  override readonly name = 'OrderClosedError';

  constructor(readonly reason: OrderClosure) {
    super(`The order is ${reason}`);
  }
}
