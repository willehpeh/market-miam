import { PaymentId } from '../order';

export class CaptureRefusedError extends Error {
  override readonly name = 'CaptureRefusedError';

  constructor(
    paymentId: PaymentId,
    readonly code?: string,
  ) {
    super([`The capture of payment ${paymentId.value()} was refused`, code].filter(Boolean).join(': '));
  }
}
