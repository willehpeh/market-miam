import { CheckpointedProcessor, UnconvertedProcessor, StoredEvent } from '@market-miam/event-sourcing';
import { OrderAccepted, PaymentId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';

@CheckpointedProcessor('captures-payments')
export class CapturesPayments implements UnconvertedProcessor {
  constructor(private readonly payments: Payments) {}

  async handle({ payload: { accountId, paymentId } }: StoredEvent<OrderAccepted>): Promise<void> {
    await this.payments.capture(new PaymentAccountId(accountId), new PaymentId(paymentId));
  }

  eventTypes(): string[] {
    return ['OrderAccepted'];
  }
}
