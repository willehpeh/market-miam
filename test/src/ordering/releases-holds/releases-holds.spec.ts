import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription } from '@market-miam/event-sourcing';
import { InMemoryPayments, PaymentsUnreachableError, ReleasesHolds } from '@market-miam/ordering';
import { captureRefused, orderAccepted, orderLeftUnpaid, dayClosedByHand, orderBookStream, orderCancelled, orderExpired, orderNotPlaced, orderPlaced, orderRefusedByClosing, orderRefusedForSoldOutDish, orderWithdrawn } from '../order-events';
import { processorSubscription } from '../../processor-subscription';

describe('Releases Holds', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;
  let subscription: ProcessorSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    subscription = processorSubscription(store, new ReleasesHolds(payments), new InMemoryCheckpoint('releases-holds'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('releases the hold of a refused order', async () => {
    given(orderPlaced(), orderRefusedForSoldOutDish());

    await subscription.poll();

    expect(payments.releasedHolds()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });

  it('releases the hold of a cancelled order', async () => {
    given(orderPlaced(), orderCancelled());

    await subscription.poll();

    expect(payments.releasedHolds()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });

  it('releases the hold of an expired order', async () => {
    given(orderPlaced(), orderExpired());

    await subscription.poll();

    expect(payments.releasedHolds()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });

  it('releases the hold of an order not placed', async () => {
    given(orderNotPlaced());

    await subscription.poll();

    expect(payments.releasedHolds()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });

  it('releases the hold of a withdrawn order', async () => {
    given(orderPlaced(), orderWithdrawn());

    await subscription.poll();

    expect(payments.releasedHolds()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });

  it('releases the hold of an order refused by closing the day', async () => {
    given(orderPlaced(), dayClosedByHand(), orderRefusedByClosing());

    await subscription.poll();

    expect(payments.releasedHolds()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });

  it('releases the hold of an order refused for a sold-out dish', async () => {
    given(orderPlaced(), orderRefusedForSoldOutDish());

    await subscription.poll();

    expect(payments.releasedHolds()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });

  it('releases the hold of an order left unpaid', async () => {
    given(orderPlaced(), orderAccepted(), captureRefused(), orderLeftUnpaid());

    await subscription.poll();

    expect(payments.releasedHolds()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });

  it('tries the release again when Stripe gives no answer', async () => {
    given(orderPlaced(), orderRefusedForSoldOutDish());

    payments.goUnreachable();
    await expect(subscription.poll()).rejects.toThrow(PaymentsUnreachableError);
    payments.comeBack();
    await subscription.poll();

    expect(payments.releasedHolds()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });
});
