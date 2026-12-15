import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription } from '@market-miam/event-sourcing';
import { InMemoryPayments, PaymentsUnreachableError, RefundsPaymentsCapturedByHand } from '@market-miam/ordering';
import { orderBookStream, orderPlaced, paymentCapturedByHand } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

describe('Refunds Payments Captured By Hand', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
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

  it('tries the refund again when Stripe gives no answer', async () => {
    given(orderPlaced(), paymentCapturedByHand());

    payments.goUnreachable();
    await expect(subscription.poll()).rejects.toThrow(PaymentsUnreachableError);
    payments.comeBack();
    await subscription.poll();

    expect(payments.refundedPayments()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });
});
