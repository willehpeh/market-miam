import { Instant } from '@market-miam/common';
import { PaymentId, VendorMarketDay, VendorMarketDaySnapshot } from '../order';

export type PaymentCapturedByHandAlarmSnapshot = VendorMarketDaySnapshot & { paymentId: string; capturedAt: string };

export class PaymentCapturedByHandAlarm {
  constructor(
    private readonly _day: VendorMarketDay,
    private readonly _paymentId: PaymentId,
    private readonly _capturedAt: Instant,
  ) {}

  value(): PaymentCapturedByHandAlarmSnapshot {
    return { ...this._day.value(), paymentId: this._paymentId.value(), capturedAt: this._capturedAt.value() };
  }
}
