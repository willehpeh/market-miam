import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import {
  CollectionCode,
  CollectionCodes,
  InMemoryPayments,
  OrderBooks,
  PaymentAccountId,
  PaymentId,
  PaymentNotTakenError,
  RecordPaymentTaken,
  RecordPaymentTakenHandler,
  UnknownOrderError,
} from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import {
  captureRefused,
  dayClosedByHand,
  orderLeftUnpaid,
  orderAccepted,
  orderBookStream,
  orderCancelled,
  orderCapturedByHand,
  orderExpired,
  orderNotPlaced,
  orderPlaced,
  orderRefusedByClosing,
  orderWithdrawn,
  paymentCapturedByHand,
  paymentTaken,
  orderRefusedForSoldOutDish
} from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

class StubCollectionCodes implements CollectionCodes {
  private readonly codes: CollectionCode[];

  constructor(...codes: string[]) {
    this.codes = codes.map((code) => new CollectionCode(code));
  }

  next(): CollectionCode {
    const code = this.codes.shift();
    if (!code) {
      throw new Error('No code left to give');
    }
    return code;
  }
}

describe('Record Payment Taken', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;

  beforeEach(async () => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
    await payments.capture(new PaymentAccountId('acct_test_1'), new PaymentId('pi_test_1'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const recordPayment = (codes: CollectionCodes, paymentId = 'pi_test_1') =>
    new RecordPaymentTakenHandler(payments, new OrderBooks(new VendorScopedEvents(store)), codes)
      .execute(new RecordPaymentTaken('acct_test_1', paymentId, '2026-11-21T11:45:07.000Z'));

  it('records an accepted order’s payment with the customer’s code and the amount Stripe says it took', async () => {
    given(orderPlaced(), orderAccepted());

    await recordPayment(new StubCollectionCodes('123456'));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        ...paymentTaken({ code: '123456', amount: 3400, takenAt: '2026-11-21T11:45:07.000Z' }),
      }),
    ]);
  });

  it('records nothing while Stripe doesn’t yet show the payment taken, for its notice to come again', async () => {
    given(orderPlaced(), orderAccepted());
    payments.complete('cs_test_2', TestCompletedCheckout.with({ paymentId: 'pi_test_held' }));

    await expect(recordPayment(new StubCollectionCodes('123456'), 'pi_test_held')).rejects.toThrow(PaymentNotTakenError);

    expect(store.newEvents()).toEqual([]);
  });

  it('makes another code when the first is already in the book', async () => {
    const earlier = { orderId: 'earlier-order-id' };
    given(
      orderPlaced({ ...earlier, paymentId: 'pi_test_earlier' }),
      orderAccepted(earlier),
      paymentTaken({ ...earlier, code: '123456' }),
      orderPlaced({ number: 2 }),
      orderAccepted(),
    );

    await recordPayment(new StubCollectionCodes('123456', '654321'));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        ...paymentTaken({ code: '654321', amount: 3400, takenAt: '2026-11-21T11:45:07.000Z' }),
      }),
    ]);
  });

  it('records nothing when Stripe sends the payment again', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken());

    await recordPayment(new StubCollectionCodes('654321'));

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses a payment for an order the book didn’t place, recording nothing', async () => {
    given(orderPlaced({ orderId: 'another-order-id', paymentId: 'pi_test_another' }));

    await expect(recordPayment(new StubCollectionCodes('123456'))).rejects.toThrow(UnknownOrderError);

    expect(store.newEvents()).toEqual([]);
  });

  it('records a payment captured by hand, with the amount Stripe says it took, on an order awaiting an answer, and the order captured by hand', async () => {
    given(orderPlaced());

    await recordPayment(new StubCollectionCodes('123456'));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...paymentCapturedByHand({ amount: 3400, capturedAt: '2026-11-21T11:45:07.000Z' }) }),
      expect.objectContaining({ streamId: orderBookStream(), ...orderCapturedByHand({ capturedAt: '2026-11-21T11:45:07.000Z' }) }),
    ]);
  });

  it.each([
    ['refused', [orderPlaced(), orderRefusedForSoldOutDish()]],
    ['cancelled', [orderPlaced(), orderCancelled()]],
    ['expired', [orderPlaced(), orderExpired()]],
    ['withdrawn', [orderPlaced(), orderWithdrawn()]],
    ['refused by closing', [orderPlaced(), dayClosedByHand(), orderRefusedByClosing()]],
    ['left unpaid', [orderPlaced(), orderAccepted(), captureRefused(), orderLeftUnpaid()]],
    ['not placed', [orderNotPlaced()]],
  ])('records only a payment captured by hand on an order %s', async (_, history) => {
    given(...history);

    await recordPayment(new StubCollectionCodes('123456'));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...paymentCapturedByHand({ amount: 3400, capturedAt: '2026-11-21T11:45:07.000Z' }) }),
    ]);
  });

  it('records nothing when Stripe sends a payment captured by hand again', async () => {
    given(orderPlaced(), paymentCapturedByHand(), orderCapturedByHand());

    await recordPayment(new StubCollectionCodes('123456'));

    expect(store.newEvents()).toEqual([]);
  });
});
