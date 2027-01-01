import { Command } from '@nestjs/cqrs';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { OrderCancelled, OrderExpired, OrderLeftUnpaid, OrderNotPlaced, OrderRefusedByClosing, OrderRefusedForSoldOutDish, OrderWithdrawn, PaymentId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';

@CheckpointedProcessor('releases-holds')
export class ReleasesHolds implements Processor {
  constructor(private readonly payments: Payments) {}

  async process({
    payload: { accountId, paymentId },
  }: StoredEvent<OrderNotPlaced | OrderRefusedByClosing | OrderRefusedForSoldOutDish | OrderCancelled | OrderExpired | OrderWithdrawn | OrderLeftUnpaid>): Promise<Command<unknown>[]> {
    await this.payments.release(new PaymentAccountId(accountId), new PaymentId(paymentId));
    return [];
  }

  eventTypes(): string[] {
    return ['OrderNotPlaced', 'OrderRefusedByClosing', 'OrderRefusedForSoldOutDish', 'OrderCancelled', 'OrderExpired', 'OrderWithdrawn', 'OrderLeftUnpaid'];
  }
}
