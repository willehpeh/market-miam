import { PaymentId } from '../order';

export class PaymentNotTakenError extends Error {
  override readonly name = 'PaymentNotTakenError';

  constructor(paymentId: PaymentId) {
    super(`Payment ${paymentId.value()} is not yet shown taken`);
  }
}
