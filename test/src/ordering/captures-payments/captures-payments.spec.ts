import {
  CheckpointedProcessor,
  DomainEvent,
  InMemoryCheckpoint,
  InMemoryEventStore,
  PollingSubscription,
  Processor,
} from '@market-miam/event-sourcing';
import { InMemoryPayments, Payments } from '@market-miam/ordering';
import { orderAccepted, orderBookStream, orderPlaced } from '../order-events';

@CheckpointedProcessor('captures-payments')
class CapturesPayments implements Processor {
  constructor(private readonly payments: Payments) {}

  handle(): Promise<void> {
    return Promise.resolve();
  }

  eventTypes(): string[] {
    return ['OrderAccepted'];
  }
}

describe('Captures Payments', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    subscription = new PollingSubscription(store, new CapturesPayments(payments), new InMemoryCheckpoint('captures-payments'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('captures the hold of an accepted order', async () => {
    given(orderPlaced(), orderAccepted());

    await subscription.poll();

    expect(payments.capturedPayments()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });
});
