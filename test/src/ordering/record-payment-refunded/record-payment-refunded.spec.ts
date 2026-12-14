import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import {
  InMemoryPayments,
  InvalidAmountError,
  OrderBooks,
  OrderNotPaidError,
  RecordPaymentRefunded,
  RecordPaymentRefundedHandler,
  UnknownOrderError,
} from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderCollected, orderForfeitedByVendor, orderNotCollected, orderPlaced, orderRefundedInFull, paymentCapturedByHand, paymentRefunded, paymentTaken } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

describe('Record Payment Refunded', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const recordRefund = (refundId: string, amount: number) =>
    new RecordPaymentRefundedHandler(payments, new OrderBooks(new VendorScopedEvents(store)))
      .execute(new RecordPaymentRefunded('acct_test_1', 'pi_test_1', refundId, amount, '2026-11-21T12:30:00.000Z'));

  it.each([
    ['not yet collected', [orderPlaced(), orderAccepted(), paymentTaken()]],
    ['collected', [orderPlaced(), orderAccepted(), paymentTaken(), orderCollected()]],
  ])('records a refund of a paid order %s, with its amount', async (_, history) => {
    given(...history);

    await recordRefund('re_test_1', 500);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        ...paymentRefunded({ refundId: 're_test_1', amount: 500, refundedAt: '2026-11-21T12:30:00.000Z' }),
      }),
    ]);
  });

  it('records nothing for a refund already recorded', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentRefunded({ refundId: 're_test_1', amount: 500 }));

    await recordRefund('re_test_1', 500);

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    ['captured by hand', [orderPlaced(), paymentCapturedByHand()]],
    ['forfeited', [orderPlaced(), orderAccepted(), paymentTaken(), orderForfeitedByVendor()]],
  ])('records a refund of an order %s', async (_, history) => {
    given(...history);

    await recordRefund('re_test_1', 1850);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        ...paymentRefunded({ refundId: 're_test_1', amount: 1850, refundedAt: '2026-11-21T12:30:00.000Z' }),
      }),
    ]);
  });

  it.each([
    ['awaiting an answer', [orderPlaced()]],
    ['accepted', [orderPlaced(), orderAccepted()]],
  ])('refuses a refund on an order %s, not yet paid, recording nothing', async (_, history) => {
    given(...history);

    await expect(recordRefund('re_test_1', 1850)).rejects.toThrow(OrderNotPaidError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses a refund on an order the book never placed, recording nothing', async () => {
    given(orderPlaced({ orderId: 'another-order-id', paymentId: 'pi_test_another' }));

    await expect(recordRefund('re_test_1', 1850)).rejects.toThrow(UnknownOrderError);

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    ['in one refund', [], 're_test_1', 1850],
    ['by a second refund reaching its amount', [paymentRefunded({ refundId: 're_test_1', amount: 500 })], 're_test_2', 1350],
    ['after it was not collected', [orderNotCollected()], 're_test_1', 1850],
  ])('records a paid order not yet collected refunded in full %s', async (_, refunds, refundId, amount) => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), ...refunds);

    await recordRefund(refundId, amount);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ ...paymentRefunded({ refundId, amount, refundedAt: '2026-11-21T12:30:00.000Z' }) }),
      expect.objectContaining({ streamId: orderBookStream(), ...orderRefundedInFull({ refundedAt: '2026-11-21T12:30:00.000Z' }) }),
    ]);
  });

  it('records only the refund of a collected order refunded in full', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), orderCollected());

    await recordRefund('re_test_1', 1850);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ ...paymentRefunded({ refundId: 're_test_1', amount: 1850, refundedAt: '2026-11-21T12:30:00.000Z' }) }),
    ]);
  });

  it.each([
    ['of nothing', 0],
    ['below zero', -500],
    ['holding a fraction of a cent', 500.5],
  ])('refuses a refund of an amount %s, recording nothing', async (_, amount) => {
    given(orderPlaced(), orderAccepted(), paymentTaken());

    await expect(recordRefund('re_test_1', amount)).rejects.toThrow(InvalidAmountError);

    expect(store.newEvents()).toEqual([]);
  });
});
