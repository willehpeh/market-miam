import { PaymentId } from '../order';

export class RefundRefusedError extends Error {
  override readonly name = 'RefundRefusedError';

  constructor(
    paymentId: PaymentId,
    readonly code?: string,
  ) {
    super([`The refund of payment ${paymentId.value()} was refused`, code].filter(Boolean).join(': '));
  }
}
