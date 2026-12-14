import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, OrderBooks, RecordPaymentDisputed, RecordPaymentDisputedHandler } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderCollected, orderPlaced, paymentDisputed, paymentTaken } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

describe('Record Payment Disputed', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const recordDispute = (disputeId: string) =>
    new RecordPaymentDisputedHandler(payments, new OrderBooks(new VendorScopedEvents(store)))
      .execute(new RecordPaymentDisputed('acct_test_1', 'pi_test_1', disputeId, 1850, '2026-11-24T09:00:00.000Z'));

  it.each([
    ['not yet collected', [orderPlaced(), orderAccepted(), paymentTaken()]],
    ['collected', [orderPlaced(), orderAccepted(), paymentTaken(), orderCollected()]],
  ])('records a dispute on a paid order %s, with its amount', async (_, history) => {
    given(...history);

    await recordDispute('dp_test_1');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        ...paymentDisputed({ disputeId: 'dp_test_1', amount: 1850, disputedAt: '2026-11-24T09:00:00.000Z' }),
      }),
    ]);
  });

  it('records nothing for a dispute already recorded', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentDisputed({ disputeId: 'dp_test_1' }));

    await recordDispute('dp_test_1');

    expect(store.newEvents()).toEqual([]);
  });
});
