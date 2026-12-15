import { Amount, PaidOrder, PaymentAccountId, PaymentId, PaymentNotTakenError } from '@market-miam/ordering';
import { OrderMetadata } from './order-metadata';
import { PaymentNotFoundAtStripeError } from './payment-not-found-at-stripe.error';
import { PaymentWithoutOrderIdError } from './payment-without-order-id.error';

type StripePaymentIntent = { metadata: Record<string, string>; status: string; amount_received: number };

export class PaymentIntent {
  private constructor(
    private readonly paymentId: PaymentId,
    private readonly read: StripePaymentIntent,
  ) {}

  static async readFrom(response: Response, accountId: PaymentAccountId, paymentId: PaymentId): Promise<PaymentIntent> {
    if (!response.ok) {
      throw new PaymentNotFoundAtStripeError(accountId, paymentId, response.status);
    }
    return new PaymentIntent(paymentId, (await response.json()) as StripePaymentIntent);
  }

  paidOrder(): PaidOrder {
    return OrderMetadata.readFrom(this.read.metadata, () => new PaymentWithoutOrderIdError(this.paymentId)).paidOrder();
  }

  amountTaken(): Amount {
    if (this.read.status !== 'succeeded') {
      throw new PaymentNotTakenError(this.paymentId);
    }
    return new Amount(this.read.amount_received);
  }
}
