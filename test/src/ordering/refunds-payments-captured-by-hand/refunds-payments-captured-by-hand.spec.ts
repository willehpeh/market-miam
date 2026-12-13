import {
  CheckpointedProcessor,
  DomainEvent,
  InMemoryCheckpoint,
  InMemoryEventStore,
  PollingSubscription,
  Processor,
} from '@market-miam/event-sourcing';
import { InMemoryPayments } from '@market-miam/ordering';
import { orderBookStream, orderPlaced, paymentCapturedByHand } from '../order-events';

@CheckpointedProcessor('refunds-payments-captured-by-hand')
class RefundsPaymentsCapturedByHand implements Processor {
  constructor(private readonly payments: InMemoryPayments) {}

  handle(): Promise<void> {
    return Promise.resolve();
  }

  eventTypes(): string[] {
    return ['PaymentCapturedByHand'];
  }
}

describe('Refunds Payments Captured By Hand', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    subscription = new PollingSubscription(
      store,
      new RefundsPaymentsCapturedByHand(payments),
      new InMemoryCheckpoint('refunds-payments-captured-by-hand'),
    );
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('refunds a payment captured by hand', async () => {
    given(orderPlaced(), paymentCapturedByHand());

    await subscription.poll();

    expect(payments.refundedPayments()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });
});
