import { Email, Url } from '@market-miam/common';
import { OrderId, VendorMarketDay } from '../order';
import { Stall, StallSnapshot } from '../stalls';

export type EmailedOrderSnapshot = {
  orderId: string;
  to: string;
  stall: StallSnapshot;
  date: string;
  statusPage: string;
};

export class EmailedOrder {
  constructor(
    private readonly _orderId: OrderId,
    private readonly _to: Email,
    private readonly _stall: Stall,
    private readonly _day: VendorMarketDay,
    private readonly _statusPage: Url,
  ) {}

  value(): EmailedOrderSnapshot {
    return {
      orderId: this._orderId.value(),
      to: this._to.value(),
      stall: this._stall.value(),
      date: this._day.value().date,
      statusPage: this._statusPage.value(),
    };
  }
}
