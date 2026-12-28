import { Command } from '@nestjs/cqrs';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { OrderForfeitedByVendor, PaymentId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';

@CheckpointedProcessor('refunds-forfeited-orders')
export class RefundsForfeitedOrders implements Processor {
  constructor(private readonly payments: Payments) {}

  async process({ payload: { accountId, paymentId } }: StoredEvent<OrderForfeitedByVendor>): Promise<Command<unknown>[]> {
    await this.payments.refund(new PaymentAccountId(accountId), new PaymentId(paymentId));
    return [];
  }

  eventTypes(): string[] {
    return ['OrderForfeitedByVendor'];
  }
}
