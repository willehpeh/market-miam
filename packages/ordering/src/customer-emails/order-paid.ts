import { CollectionCode } from '../order';
import { EmailedOrder, EmailedOrderSnapshot } from './emailed-order';

export type OrderPaidSnapshot = EmailedOrderSnapshot & { code: string };

export class OrderPaid {
  constructor(
    private readonly _order: EmailedOrder,
    private readonly _code: CollectionCode,
  ) {}

  value(): OrderPaidSnapshot {
    return { ...this._order.value(), code: this._code.value() };
  }
}
