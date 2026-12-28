import { Command } from '@nestjs/cqrs';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { OrderAccepted, PaymentId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';

@CheckpointedProcessor('captures-payments')
export class CapturesPayments implements Processor {
  constructor(private readonly payments: Payments) {}

  async process({ payload: { accountId, paymentId } }: StoredEvent<OrderAccepted>): Promise<Command<unknown>[]> {
    await this.payments.capture(new PaymentAccountId(accountId), new PaymentId(paymentId));
    return [];
  }

  eventTypes(): string[] {
    return ['OrderAccepted'];
  }
}
