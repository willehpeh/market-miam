import { Amount, RefundId } from '../order';
import { OrderEmail, OrderEmailSnapshot } from './order-email';

export type OrderRefundedSnapshot = OrderEmailSnapshot & { refundId: string; amount: number };

export class OrderRefunded {
  constructor(
    private readonly _order: OrderEmail,
    private readonly _refundId: RefundId,
    private readonly _amount: Amount,
  ) {}

  value(): OrderRefundedSnapshot {
    return { ...this._order.value(), refundId: this._refundId.value(), amount: this._amount.value() };
  }
}
