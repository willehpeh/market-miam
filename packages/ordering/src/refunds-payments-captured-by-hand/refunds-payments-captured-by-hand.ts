import { CheckpointedProcessor, UnconvertedProcessor, StoredEvent } from '@market-miam/event-sourcing';
import { PaymentCapturedByHand, PaymentId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';

@CheckpointedProcessor('refunds-payments-captured-by-hand')
export class RefundsPaymentsCapturedByHand implements UnconvertedProcessor {
  constructor(private readonly payments: Payments) {}

  async handle({ payload: { accountId, paymentId } }: StoredEvent<PaymentCapturedByHand>): Promise<void> {
    await this.payments.refund(new PaymentAccountId(accountId), new PaymentId(paymentId));
  }

  eventTypes(): string[] {
    return ['PaymentCapturedByHand'];
  }
}
