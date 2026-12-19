import { Instant } from '@market-miam/common';
import { OrderEmail, OrderEmailSnapshot } from './order-email';

export type OrderReceivedSnapshot = OrderEmailSnapshot & { answerBy: string };

export class OrderReceived {
  constructor(
    private readonly _order: OrderEmail,
    private readonly _answerBy: Instant,
  ) {}

  value(): OrderReceivedSnapshot {
    return { ...this._order.value(), answerBy: this._answerBy.value() };
  }
}
