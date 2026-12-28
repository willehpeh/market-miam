import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription } from '@market-miam/event-sourcing';
import { InMemoryPayments, PaymentsUnreachableError, RefundsPaymentsCapturedByHand } from '@market-miam/ordering';
import { orderBookStream, orderPlaced, paymentCapturedByHand } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';
import { processorSubscription } from '../../processor-subscription';
import { processorContract } from '../../processor.contract';

describe('Refunds Payments Captured By Hand', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;
  let subscription: ProcessorSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
    subscription = processorSubscription(
      store,
      new RefundsPaymentsCapturedByHand(payments),
      new InMemoryCheckpoint('refunds-payments-captured-by-hand'),
    );
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  processorContract('refunds-payments-captured-by-hand', {
    store: () => store,
    processor: () => new RefundsPaymentsCapturedByHand(payments),
    examples: { PaymentCapturedByHand: () => given(orderPlaced(), paymentCapturedByHand()) },
  });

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
