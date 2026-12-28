import { Command } from '@nestjs/cqrs';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { PaymentCapturedByHand, PaymentId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';

@CheckpointedProcessor('refunds-payments-captured-by-hand')
export class RefundsPaymentsCapturedByHand implements Processor {
  constructor(private readonly payments: Payments) {}

  async process({ payload: { accountId, paymentId } }: StoredEvent<PaymentCapturedByHand>): Promise<Command<unknown>[]> {
    await this.payments.refund(new PaymentAccountId(accountId), new PaymentId(paymentId));
    return [];
  }

  eventTypes(): string[] {
    return ['PaymentCapturedByHand'];
  }
}
