import { Amount, IssuedRefund, PaymentAccountId, PaymentId, RefundId, RefundState } from '@market-miam/ordering';
import { RefundNotFoundAtStripeError } from './refund-not-found-at-stripe.error';

type RefundStatus = 'pending' | 'requires_action' | 'succeeded' | 'failed' | 'canceled';

type StripeRefund = { payment_intent: string; amount: number; status: RefundStatus };

const STATE: Record<RefundStatus, RefundState> = {
  pending: 'pending',
  requires_action: 'pending',
  succeeded: 'refunded',
  failed: 'failed',
  canceled: 'cancelled',
};

export class Refund {
  private constructor(private readonly read: StripeRefund) {}

  static async readFrom(response: Response, accountId: PaymentAccountId, refundId: RefundId): Promise<Refund> {
    if (!response.ok) {
      throw new RefundNotFoundAtStripeError(accountId, refundId, response.status);
    }
    return new Refund((await response.json()) as StripeRefund);
  }

  issued(): IssuedRefund {
    return { payment: new PaymentId(this.read.payment_intent), amount: new Amount(this.read.amount), state: STATE[this.read.status] };
  }
}
