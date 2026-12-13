import {
  CheckpointedProcessor,
  DomainEvent,
  InMemoryCheckpoint,
  InMemoryEventStore,
  PollingSubscription,
  Processor,
} from '@market-miam/event-sourcing';
import { InMemoryPayments } from '@market-miam/ordering';
import { orderBookStream, orderPlaced, orderRefused } from '../order-events';

@CheckpointedProcessor('releases-holds')
class ReleasesHolds implements Processor {
  constructor(private readonly payments: InMemoryPayments) {}

  handle(): Promise<void> {
    return Promise.resolve();
  }

  eventTypes(): string[] {
    return ['OrderRefused'];
  }
}

describe('Releases Holds', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    subscription = new PollingSubscription(store, new ReleasesHolds(payments), new InMemoryCheckpoint('releases-holds'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('releases the hold of a refused order', async () => {
    given(orderPlaced(), orderRefused());

    await subscription.poll();

    expect(payments.releasedHolds()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });
});
