import { Instant } from '@market-miam/common';
import { VendorMarketDay, VendorMarketDaySnapshot } from '../order';

export type WrongCodeAlarmSnapshot = VendorMarketDaySnapshot & { trippedAt: string };

export class WrongCodeAlarm {
  constructor(
    private readonly _day: VendorMarketDay,
    private readonly _trippedAt: Instant,
  ) {}

  value(): WrongCodeAlarmSnapshot {
    return { ...this._day.value(), trippedAt: this._trippedAt.value() };
  }
}
