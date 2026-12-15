import { Amount, DisputeId, DisputeState, PaymentAccountId, PaymentId, RaisedDispute } from '@market-miam/ordering';
import { DisputeNotFoundAtStripeError } from './dispute-not-found-at-stripe.error';

type StripeDispute = { payment_intent: string; amount: number; status: string };

const CLOSED_STATE: Partial<Record<string, DisputeState>> = { won: 'won', lost: 'lost', warning_closed: 'inquiryClosed' };

export class Dispute {
  private constructor(private readonly read: StripeDispute) {}

  static async readFrom(response: Response, accountId: PaymentAccountId, disputeId: DisputeId): Promise<Dispute> {
    if (!response.ok) {
      throw new DisputeNotFoundAtStripeError(accountId, disputeId, response.status);
    }
    return new Dispute((await response.json()) as StripeDispute);
  }

  raised(): RaisedDispute {
    return { payment: new PaymentId(this.read.payment_intent), amount: new Amount(this.read.amount), state: CLOSED_STATE[this.read.status] ?? 'open' };
  }
}
