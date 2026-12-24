import { Email } from '@market-miam/common';
import { OperatorEmails, PaymentCapturedByHandAlarm, Stalls, VendorMarketDay, VendorMarketDaySnapshot, WrongCodeAlarm } from '@market-miam/ordering';
import { AlarmedStall } from './alarmed-stall';
import { BrevoOutbox } from './brevo-outbox';
import { OperatorAlarmEmail } from './operator-alarm-email';
import { PaymentCapturedByHandEmail } from './payment-captured-by-hand-email';
import { WrongCodeAlarmEmail } from './wrong-code-alarm-email';

export class BrevoOperatorEmails implements OperatorEmails {
  constructor(
    private readonly outbox: BrevoOutbox,
    private readonly stalls: Stalls,
    private readonly operator: Email,
  ) {}

  async wrongCodeAlarm(email: WrongCodeAlarm): Promise<void> {
    const alarm = email.value();
    const day = VendorMarketDay.from(alarm);
    await this.outbox.send(new OperatorAlarmEmail('wrong-code-alarm', this.operator, new WrongCodeAlarmEmail(await this.stallOn(alarm), alarm), day.id()));
  }

  async paymentCapturedByHand(email: PaymentCapturedByHandAlarm): Promise<void> {
    const alarm = email.value();
    await this.outbox.send(
      new OperatorAlarmEmail('payment-captured-by-hand', this.operator, new PaymentCapturedByHandEmail(await this.stallOn(alarm), alarm), alarm.paymentId),
    );
  }

  private async stallOn(day: VendorMarketDaySnapshot): Promise<AlarmedStall> {
    return new AlarmedStall(await this.stalls.on(VendorMarketDay.from(day)));
  }
}
