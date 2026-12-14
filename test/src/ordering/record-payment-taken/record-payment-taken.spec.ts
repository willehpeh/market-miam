import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import {
  CollectionCode,
  CollectionCodes,
  InMemoryPayments,
  OrderBooks,
  RecordPaymentTaken,
  RecordPaymentTakenHandler,
  UnknownOrderError,
} from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderNotPlaced, orderPlaced, paymentCapturedByHand, paymentTaken } from '../order-events';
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

class InvalidAmountError extends Error {}

describe('Record Payment Taken', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const recordPayment = (codes: CollectionCodes, amount = 1850) =>
    new RecordPaymentTakenHandler(payments, new OrderBooks(new VendorScopedEvents(store)), codes)
      .execute(new RecordPaymentTaken('acct_test_1', 'pi_test_1', amount, '2026-11-21T11:45:07.000Z'));

  it('records an accepted order’s payment with the customer’s code and the amount Stripe captured', async () => {
    given(orderPlaced(), orderAccepted());

    await recordPayment(new StubCollectionCodes('123456'));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        ...paymentTaken({ code: '123456', amount: 1850, takenAt: '2026-11-21T11:45:07.000Z' }),
      }),
    ]);
  });

  it('makes another code when the book already holds the first', async () => {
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
        ...paymentTaken({ code: '654321', takenAt: '2026-11-21T11:45:07.000Z' }),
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

  it('records a payment captured by hand, with the amount Stripe captured, on an order awaiting an answer', async () => {
    given(orderPlaced());

    await recordPayment(new StubCollectionCodes('123456'));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...paymentCapturedByHand({ amount: 1850, capturedAt: '2026-11-21T11:45:07.000Z' }) }),
    ]);
  });

  it('records a payment captured by hand on an order not placed', async () => {
    given(orderNotPlaced());

    await recordPayment(new StubCollectionCodes('123456'));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...paymentCapturedByHand({ capturedAt: '2026-11-21T11:45:07.000Z' }) }),
    ]);
  });

  it('records nothing when Stripe sends a payment captured by hand again', async () => {
    given(orderPlaced(), paymentCapturedByHand());

    await recordPayment(new StubCollectionCodes('123456'));

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    ['of nothing', 0],
    ['below zero', -1850],
    ['holding a fraction of a cent', 1850.5],
  ])('refuses an amount %s, recording nothing', async (_, amount) => {
    given(orderPlaced(), orderAccepted());

    await expect(recordPayment(new StubCollectionCodes('123456'), amount)).rejects.toThrow(InvalidAmountError);

    expect(store.newEvents()).toEqual([]);
  });
});
