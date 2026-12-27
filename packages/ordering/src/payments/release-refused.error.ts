import { PaymentId } from '../order';

export class ReleaseRefusedError extends Error {
  override readonly name = 'ReleaseRefusedError';

  constructor(paymentId: PaymentId) {
    super(`The release of payment ${paymentId.value()} was refused`);
  }
}
