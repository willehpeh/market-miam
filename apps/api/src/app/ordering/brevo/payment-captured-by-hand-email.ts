import { PaymentCapturedByHandAlarmSnapshot } from '@market-miam/ordering';
import { AlarmPage } from './alarm-page';
import { AlarmedStall } from './alarmed-stall';
import { EmailWords } from './brevo-email';

export class PaymentCapturedByHandEmail implements EmailWords {
  private readonly page: AlarmPage;

  constructor(
    private readonly stall: AlarmedStall,
    alarm: PaymentCapturedByHandAlarmSnapshot,
  ) {
    this.page = new AlarmPage('A payment was captured by hand', [
      ...stall.whereOn(alarm.date),
      `Payment: ${alarm.paymentId}`,
      'It was captured in Stripe, outside the app, and has been refunded automatically.',
    ]);
  }

  subject(): string {
    return `Alarm: payment captured by hand at ${this.stall.subdomain()}`;
  }

  text(): string {
    return this.page.text();
  }

  html(): string {
    return this.page.html();
  }
}
