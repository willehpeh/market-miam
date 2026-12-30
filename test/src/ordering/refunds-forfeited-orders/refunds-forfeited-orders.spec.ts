import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription } from '@market-miam/event-sourcing';
import { InMemoryPayments, PaymentAccountId, PaymentId, RefundsForfeitedOrders } from '@market-miam/ordering';
import { orderAccepted, orderBookStream, orderForfeitedByVendor, orderPlaced, paymentTaken } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';
import { processorSubscription } from '../../processor-subscription';

describe('Refunds Forfeited Orders', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;
  let subscription: ProcessorSubscription;

  beforeEach(async () => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
    await payments.capture(new PaymentAccountId('acct_test_1'), new PaymentId('pi_test_1'));
    subscription = processorSubscription(store, new RefundsForfeitedOrders(payments), new InMemoryCheckpoint('refunds-forfeited-orders'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('refunds the payment of an order forfeited by the vendor', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), orderForfeitedByVendor());

    await subscription.poll();

    expect(payments.refundedPayments()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });
});
