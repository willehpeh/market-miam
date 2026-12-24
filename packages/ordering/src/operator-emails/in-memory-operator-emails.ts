import { OperatorEmails } from './operator-emails';
import { OperatorEmailsUnreachableError } from './operator-emails-unreachable.error';
import { PaymentCapturedByHandAlarm, PaymentCapturedByHandAlarmSnapshot } from './payment-captured-by-hand-alarm';
import { WrongCodeAlarm, WrongCodeAlarmSnapshot } from './wrong-code-alarm';

type SentAlarm = WrongCodeAlarmSnapshot | PaymentCapturedByHandAlarmSnapshot;

export class InMemoryOperatorEmails implements OperatorEmails {
  private readonly delivered = new Map<string, { kind: string; email: SentAlarm }>();
  private reachable = true;

  async wrongCodeAlarm(email: WrongCodeAlarm): Promise<void> {
    const alarm = email.value();
    this.deliverOnce('wrong-code-alarm', [alarm.vendorId, alarm.marketId, alarm.date].join('/'), alarm);
  }

  async paymentCapturedByHand(email: PaymentCapturedByHandAlarm): Promise<void> {
    const alarm = email.value();
    this.deliverOnce('payment-captured-by-hand', alarm.paymentId, alarm);
  }

  goUnreachable(): void {
    this.reachable = false;
  }

  comeBack(): void {
    this.reachable = true;
  }

  sent(kind?: string): SentAlarm[] {
    return [...this.delivered.values()].filter((sent) => kind === undefined || sent.kind === kind).map(({ email }) => email);
  }

  private deliverOnce(kind: string, of: string, email: SentAlarm): void {
    if (!this.reachable) {
      throw new OperatorEmailsUnreachableError();
    }
    const key = [kind, of].join('/');
    if (!this.delivered.has(key)) {
      this.delivered.set(key, { kind, email });
    }
  }
}
