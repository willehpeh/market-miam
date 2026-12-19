import { OrderEmail, OrderEmailSnapshot } from './order-email';

export type OrderEndedReason = 'refused' | 'closed' | 'expired' | 'cancelled' | 'withdrawn' | 'released' | 'not-placed';

export type OrderEndedSnapshot = OrderEmailSnapshot & { reason: OrderEndedReason };

export class OrderEnded {
  constructor(
    private readonly _order: OrderEmail,
    private readonly _reason: OrderEndedReason,
  ) {}

  value(): OrderEndedSnapshot {
    return { ...this._order.value(), reason: this._reason };
  }
}
