import { Email, Url } from '@market-miam/common';
import { OrderId, VendorMarketDay } from '../order';
import { Stall, StallSnapshot } from '../stalls';

export type OrderEndedReason = 'refused' | 'closed' | 'expired' | 'cancelled' | 'withdrawn' | 'released' | 'not-placed';

export type OrderEndedSnapshot = {
  orderId: string;
  to: string;
  stall: StallSnapshot;
  date: string;
  reason: OrderEndedReason;
  statusPage: string;
};

export class OrderEnded {
  constructor(
    private readonly _orderId: OrderId,
    private readonly _to: Email,
    private readonly _stall: Stall,
    private readonly _day: VendorMarketDay,
    private readonly _reason: OrderEndedReason,
    private readonly _statusPage: Url,
  ) {}

  value(): OrderEndedSnapshot {
    return {
      orderId: this._orderId.value(),
      to: this._to.value(),
      stall: this._stall.value(),
      date: this._day.value().date,
      reason: this._reason,
      statusPage: this._statusPage.value(),
    };
  }
}
