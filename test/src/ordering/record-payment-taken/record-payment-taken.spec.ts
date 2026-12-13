import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import {
  CollectionCode,
  CollectionCodes,
  InMemoryPayments,
  OrderBooks,
  RecordPaymentTaken,
  RecordPaymentTakenHandler,
} from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderPlaced } from '../order-events';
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

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const recordPayment = (codes: CollectionCodes) =>
    new RecordPaymentTakenHandler(payments, new OrderBooks(new VendorScopedEvents(store)), codes)
      .execute(new RecordPaymentTaken('acct_test_1', 'pi_test_1', '2026-11-21T11:45:07.000Z'));

  it('records an accepted order’s payment with the customer’s code', async () => {
    given(orderPlaced(), orderAccepted());

    await recordPayment(new StubCollectionCodes('123456'));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        type: 'PaymentTaken',
        payload: {
          vendorId: 'vendor-id',
          marketId: 'market-id',
          date: '2026-11-21',
          orderId: 'order-id',
          code: '123456',
          takenAt: '2026-11-21T11:45:07.000Z',
        },
      }),
    ]);
  });
});
