import { EmailedOrder, EmailedOrderSnapshot } from './emailed-order';

export type OrderEndedReason = 'refused' | 'closed' | 'expired' | 'cancelled' | 'withdrawn' | 'released' | 'not-placed';

export type OrderEndedSnapshot = EmailedOrderSnapshot & { reason: OrderEndedReason };

export class OrderEnded {
  constructor(
    private readonly _order: EmailedOrder,
    private readonly _reason: OrderEndedReason,
  ) {}

  value(): OrderEndedSnapshot {
    return { ...this._order.value(), reason: this._reason };
  }
}
