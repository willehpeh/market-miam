import { Instant, Url } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { Amount, OrderId } from '../order';

export type OrderToAnswerSnapshot = { vendorId: string; orderId: string; number: number; total: number; answerBy: string; liveScreen: string };

export class OrderToAnswer {
  constructor(
    private readonly _vendorId: VendorId,
    private readonly _orderId: OrderId,
    private readonly _number: number,
    private readonly _total: Amount,
    private readonly _answerBy: Instant,
    private readonly _liveScreen: Url,
  ) {}

  value(): OrderToAnswerSnapshot {
    return {
      vendorId: this._vendorId.value(),
      orderId: this._orderId.value(),
      number: this._number,
      total: this._total.value(),
      answerBy: this._answerBy.value(),
      liveScreen: this._liveScreen.value(),
    };
  }
}
