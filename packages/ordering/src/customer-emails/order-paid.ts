import { Email, Url } from '@market-miam/common';
import { CollectionCode, OrderId, VendorMarketDay } from '../order';
import { Stall, StallSnapshot } from '../stalls';

export type OrderPaidSnapshot = {
  orderId: string;
  to: string;
  stall: StallSnapshot;
  date: string;
  code: string;
  statusPage: string;
};

export class OrderPaid {
  constructor(
    private readonly _orderId: OrderId,
    private readonly _to: Email,
    private readonly _stall: Stall,
    private readonly _day: VendorMarketDay,
    private readonly _code: CollectionCode,
    private readonly _statusPage: Url,
  ) {}

  value(): OrderPaidSnapshot {
    return {
      orderId: this._orderId.value(),
      to: this._to.value(),
      stall: this._stall.value(),
      date: this._day.value().date,
      code: this._code.value(),
      statusPage: this._statusPage.value(),
    };
  }
}
