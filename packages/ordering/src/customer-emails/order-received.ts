import { Email, Instant, Url } from '@market-miam/common';
import { OrderId, VendorMarketDay } from '../order';
import { Stall, StallSnapshot } from '../stalls';

export type OrderReceivedSnapshot = {
  orderId: string;
  to: string;
  stall: StallSnapshot;
  date: string;
  answerBy: string;
  statusPage: string;
};

export class OrderReceived {
  constructor(
    private readonly _orderId: OrderId,
    private readonly _to: Email,
    private readonly _stall: Stall,
    private readonly _day: VendorMarketDay,
    private readonly _answerBy: Instant,
    private readonly _statusPage: Url,
  ) {}

  value(): OrderReceivedSnapshot {
    return {
      orderId: this._orderId.value(),
      to: this._to.value(),
      stall: this._stall.value(),
      date: this._day.value().date,
      answerBy: this._answerBy.value(),
      statusPage: this._statusPage.value(),
    };
  }
}
