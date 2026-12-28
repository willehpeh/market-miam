import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription } from '@market-miam/event-sourcing';
import { InMemoryPayments, RefundsForfeitedOrders } from '@market-miam/ordering';
import { orderAccepted, orderBookStream, orderForfeitedByVendor, orderPlaced, paymentTaken } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';
import { processorSubscription } from '../../processor-subscription';
import { processorContract } from '../../processor.contract';

describe('Refunds Forfeited Orders', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;
  let subscription: ProcessorSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
    subscription = processorSubscription(store, new RefundsForfeitedOrders(payments), new InMemoryCheckpoint('refunds-forfeited-orders'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  processorContract('refunds-forfeited-orders', {
    store: () => store,
    processor: () => new RefundsForfeitedOrders(payments),
    examples: { OrderForfeitedByVendor: () => given(orderPlaced(), orderAccepted(), paymentTaken(), orderForfeitedByVendor()) },
  });

  it('refunds the payment of an order forfeited by the vendor', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), orderForfeitedByVendor());

    await subscription.poll();

    expect(payments.refundedPayments()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });
});
