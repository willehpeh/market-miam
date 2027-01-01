import { Command } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { OrderAccepted, PaymentId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';
import { RecordCaptureRefused } from '../record-capture-refused';

@CheckpointedProcessor('captures-payments')
export class CapturesPayments implements Processor {
  constructor(
    private readonly payments: Payments,
    private readonly clock: Clock,
  ) {}

  async process(event: StoredEvent<OrderAccepted>): Promise<Command<unknown>[]> {
    const { accountId, paymentId, marketId, date, orderId } = event.payload;
    const capture = await this.payments.capture(new PaymentAccountId(accountId), new PaymentId(paymentId));
    return capture === 'declined' ? [new RecordCaptureRefused(vendorIdFrom(event), marketId, date, orderId, this.clock.now().value())] : [];
  }

  eventTypes(): string[] {
    return ['OrderAccepted'];
  }
}
