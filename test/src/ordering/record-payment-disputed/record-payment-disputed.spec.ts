import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import {
  InMemoryPayments,
  OrderBooks,
  OrderNotPaidError,
  RecordPaymentDisputed,
  RecordPaymentDisputedHandler,
  UnknownOrderError,
} from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderCollected, orderNotCollected, orderPlaced, paymentDisputed, paymentTaken } from '../order-events';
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

  const recordDispute = (disputeId: string) => {
    payments.showDispute({ disputeId, paymentId: 'pi_test_1', amount: 1850, state: 'open' });
    return new RecordPaymentDisputedHandler(payments, new OrderBooks(new VendorScopedEvents(store)))
      .execute(new RecordPaymentDisputed('acct_test_1', disputeId, '2026-11-24T09:00:00.000Z'));
  };

  it.each([
    ['not yet collected', [orderPlaced(), orderAccepted(), paymentTaken()]],
    ['not collected by the end of the day', [orderPlaced(), orderAccepted(), paymentTaken(), orderNotCollected()]],
  ])('records the dispute Stripe shows on a paid order %s, with its amount, and the order disputed', async (_, history) => {
    given(...history);

    await recordDispute('dp_test_1');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        ...paymentDisputed({ disputeId: 'dp_test_1', amount: 1850, disputedAt: '2026-11-24T09:00:00.000Z' }),
      }),
      expect.objectContaining({
        streamId: orderBookStream(),
        type: 'OrderDisputed',
        payload: {
          vendorId: 'vendor-id',
          orderId: 'order-id',
          marketId: 'market-id',
          date: '2026-11-21',
          paymentId: 'pi_test_1',
          disputedAt: '2026-11-24T09:00:00.000Z',
        },
      }),
    ]);
  });

  it.each([
    ['collected', [orderPlaced(), orderAccepted(), paymentTaken(), orderCollected()]],
  ])('records the dispute Stripe shows on a paid order %s, with its amount', async (_, history) => {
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

  it.each([
    ['awaiting an answer', [orderPlaced()]],
    ['accepted', [orderPlaced(), orderAccepted()]],
  ])('refuses a dispute on an order %s, not yet paid, recording nothing', async (_, history) => {
    given(...history);

    await expect(recordDispute('dp_test_1')).rejects.toThrow(OrderNotPaidError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses a dispute on an order the book never placed, recording nothing', async () => {
    given(orderPlaced({ orderId: 'another-order-id', paymentId: 'pi_test_another' }));

    await expect(recordDispute('dp_test_1')).rejects.toThrow(UnknownOrderError);

    expect(store.newEvents()).toEqual([]);
  });
});
