import { LocalDate } from '@market-miam/common';
import { MarketId, VendorId } from '@market-miam/shared-kernel';

export class OrderBookId {
  constructor(
    private readonly _vendorId: VendorId,
    private readonly _marketId: MarketId,
    private readonly _date: LocalDate,
  ) {}

  streamId(): string {
    return ['ordering-order-book', this._vendorId.value(), this._marketId.value(), this._date.value()].join('/');
  }
}
