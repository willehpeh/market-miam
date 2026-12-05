import { LocalDate } from '@market-miam/common';
import { MarketId, VendorId } from '@market-miam/shared-kernel';

export type OrderBookIdSnapshot = {
  vendorId: string;
  marketId: string;
  date: string;
};

export class OrderBookId {
  constructor(
    private readonly _vendorId: VendorId,
    private readonly _marketId: MarketId,
    private readonly _date: LocalDate,
  ) {}

  value(): OrderBookIdSnapshot {
    return { vendorId: this._vendorId.value(), marketId: this._marketId.value(), date: this._date.value() };
  }

  streamId(): string {
    return ['ordering-order-book', this._vendorId.value(), this._marketId.value(), this._date.value()].join('/');
  }
}
