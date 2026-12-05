import { LocalDate } from '@market-miam/common';
import { MarketId, VendorId } from '@market-miam/shared-kernel';

export type VendorMarketDaySnapshot = {
  vendorId: string;
  marketId: string;
  date: string;
};

export class VendorMarketDay {
  constructor(
    private readonly _vendorId: VendorId,
    private readonly _marketId: MarketId,
    private readonly _date: LocalDate,
  ) {}

  value(): VendorMarketDaySnapshot {
    return { vendorId: this._vendorId.value(), marketId: this._marketId.value(), date: this._date.value() };
  }
}
