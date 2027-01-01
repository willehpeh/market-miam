import { RanOut } from '../order';
import { OrderEmail, OrderEmailSnapshot } from './order-email';

export type OrderEndedReason = 'closed' | 'expired' | 'cancelled' | 'withdrawn' | 'released' | 'payment-refused' | 'not-placed';

type Ending = { reason: OrderEndedReason } | { reason: 'sold-out'; soldOut: RanOut };

export type OrderEndedSnapshot = OrderEmailSnapshot & Ending;

export class OrderEnded {
  private constructor(
    private readonly _order: OrderEmail,
    private readonly _ending: Ending,
  ) {}

  static as(reason: OrderEndedReason, order: OrderEmail): OrderEnded {
    return new OrderEnded(order, { reason });
  }

  static asSoldOut(soldOut: RanOut, order: OrderEmail): OrderEnded {
    return new OrderEnded(order, { reason: 'sold-out', soldOut });
  }

  value(): OrderEndedSnapshot {
    return { ...this._order.value(), ...this._ending };
  }
}
