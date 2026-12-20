import { Instant, LocalDate } from '@market-miam/common';
import { MarketId, VendorId } from '@market-miam/shared-kernel';

export type MarketDaySnapshot = {
  marketId: string;
  date: string;
};

export type VendorMarketDaySnapshot = MarketDaySnapshot & {
  vendorId: string;
};

export class VendorMarketDay {
  constructor(
    private readonly _vendorId: VendorId,
    private readonly _marketId: MarketId,
    private readonly _date: LocalDate,
  ) {}

  static from({ vendorId, marketId, date }: VendorMarketDaySnapshot): VendorMarketDay {
    return new VendorMarketDay(new VendorId(vendorId), new MarketId(marketId), new LocalDate(date));
  }

  vendorId(): VendorId {
    return this._vendorId;
  }

  id(): string {
    return [this._vendorId.value(), this._marketId.value(), this._date.value()].join('/');
  }

  isBefore(date: LocalDate): boolean {
    return this._date.isBefore(date);
  }

  isOverAt(at: Instant): boolean {
    return this.isBefore(at.inParis().date());
  }

  marketDay(): MarketDaySnapshot {
    return { marketId: this._marketId.value(), date: this._date.value() };
  }

  value(): VendorMarketDaySnapshot {
    return { vendorId: this._vendorId.value(), ...this.marketDay() };
  }
}
