import { PaymentId } from '@market-miam/ordering';

export class PaymentWithoutOrderIdError extends Error {
  override readonly name = 'PaymentWithoutOrderIdError';

  constructor(readonly paymentId: PaymentId) {
    super(`Stripe holds payment ${paymentId.value()}, naming no order, which Market Miam didn't make or made before payments named their order`);
  }
}
