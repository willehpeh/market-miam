import { PaymentId } from '../order';

export class CaptureRefusedError extends Error {
  override readonly name = 'CaptureRefusedError';

  constructor(paymentId: PaymentId) {
    super(`The capture of payment ${paymentId.value()} was refused`);
  }
}
