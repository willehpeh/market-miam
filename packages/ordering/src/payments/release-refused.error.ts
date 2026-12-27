import { PaymentId } from '../order';

export class ReleaseRefusedError extends Error {
  override readonly name = 'ReleaseRefusedError';

  constructor(
    paymentId: PaymentId,
    readonly code?: string,
  ) {
    super([`The release of payment ${paymentId.value()} was refused`, code].filter(Boolean).join(': '));
  }
}
