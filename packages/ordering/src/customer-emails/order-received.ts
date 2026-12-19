import { Instant } from '@market-miam/common';
import { EmailedOrder, EmailedOrderSnapshot } from './emailed-order';

export type OrderReceivedSnapshot = EmailedOrderSnapshot & { answerBy: string };

export class OrderReceived {
  constructor(
    private readonly _order: EmailedOrder,
    private readonly _answerBy: Instant,
  ) {}

  value(): OrderReceivedSnapshot {
    return { ...this._order.value(), answerBy: this._answerBy.value() };
  }
}
