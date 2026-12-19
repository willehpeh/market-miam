import { CollectionCode } from '../order';
import { OrderEmail, OrderEmailSnapshot } from './order-email';

export type OrderPaidSnapshot = OrderEmailSnapshot & { code: string };

export class OrderPaid {
  constructor(
    private readonly _order: OrderEmail,
    private readonly _code: CollectionCode,
  ) {}

  value(): OrderPaidSnapshot {
    return { ...this._order.value(), code: this._code.value() };
  }
}
