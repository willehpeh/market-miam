import { PaymentCapturedByHandAlarm } from './payment-captured-by-hand-alarm';
import { WrongCodeAlarm } from './wrong-code-alarm';

export abstract class OperatorEmails {
  abstract wrongCodeAlarm(email: WrongCodeAlarm): Promise<void>;
  abstract paymentCapturedByHand(email: PaymentCapturedByHandAlarm): Promise<void>;
}
