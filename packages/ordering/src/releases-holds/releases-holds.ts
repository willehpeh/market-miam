import { CheckpointedProcessor, UnconvertedProcessor, StoredEvent } from '@market-miam/event-sourcing';
import { OrderCancelled, OrderExpired, OrderNotPlaced, OrderRefused, OrderRefusedByClosing, OrderWithdrawn, PaymentId } from '../order';
import { PaymentAccountId } from '../payment-accounts';
import { Payments } from '../payments';

@CheckpointedProcessor('releases-holds')
export class ReleasesHolds implements UnconvertedProcessor {
  constructor(private readonly payments: Payments) {}

  async handle({
    payload: { accountId, paymentId },
  }: StoredEvent<OrderNotPlaced | OrderRefused | OrderRefusedByClosing | OrderCancelled | OrderExpired | OrderWithdrawn>): Promise<void> {
    await this.payments.release(new PaymentAccountId(accountId), new PaymentId(paymentId));
  }

  eventTypes(): string[] {
    return ['OrderNotPlaced', 'OrderRefused', 'OrderRefusedByClosing', 'OrderCancelled', 'OrderExpired', 'OrderWithdrawn'];
  }
}
