import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription } from '@market-miam/event-sourcing';
import { CapturesPayments, InMemoryPayments, PaymentsUnreachableError } from '@market-miam/ordering';
import { orderAccepted, orderBookStream, orderPlaced } from '../order-events';
import { processorSubscription } from '../../processor-subscription';
import { processorContract } from '../../processor.contract';

describe('Captures Payments', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;
  let subscription: ProcessorSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    subscription = processorSubscription(store, new CapturesPayments(payments), new InMemoryCheckpoint('captures-payments'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  processorContract('captures-payments', {
    store: () => store,
    processor: () => new CapturesPayments(payments),
    examples: { OrderAccepted: () => given(orderPlaced(), orderAccepted()) },
  });

  it('captures the hold of an accepted order', async () => {
    given(orderPlaced(), orderAccepted());

    await subscription.poll();

    expect(payments.capturedPayments()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });

  it('tries the capture again when Stripe gives no answer', async () => {
    given(orderPlaced(), orderAccepted());

    payments.goUnreachable();
    await expect(subscription.poll()).rejects.toThrow(PaymentsUnreachableError);
    payments.comeBack();
    await subscription.poll();

    expect(payments.capturedPayments()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });
});
