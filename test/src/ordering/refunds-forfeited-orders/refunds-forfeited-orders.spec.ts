import { CheckpointedProcessor, DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription, Processor } from '@market-miam/event-sourcing';
import { InMemoryPayments, Payments } from '@market-miam/ordering';
import { orderAccepted, orderBookStream, orderForfeitedByVendor, orderPlaced, paymentTaken } from '../order-events';

@CheckpointedProcessor('refunds-forfeited-orders')
class RefundsForfeitedOrders implements Processor {
  constructor(private readonly payments: Payments) {}

  async handle(): Promise<void> {
    return;
  }

  eventTypes(): string[] {
    return [];
  }
}

describe('Refunds Forfeited Orders', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    subscription = new PollingSubscription(store, new RefundsForfeitedOrders(payments), new InMemoryCheckpoint('refunds-forfeited-orders'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('refunds the payment of an order forfeited by the vendor', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), orderForfeitedByVendor());

    await subscription.poll();

    expect(payments.refundedPayments()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });
});
