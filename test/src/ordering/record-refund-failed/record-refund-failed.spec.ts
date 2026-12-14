import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, InvalidAmountError, OrderBooks, RecordRefundFailed, RecordRefundFailedHandler, UnknownRefundError } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderPlaced, paymentRefunded, paymentTaken, refundFailed } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

describe('Record Refund Failed', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const recordFailure = (refundId: string, amount: number) =>
    new RecordRefundFailedHandler(payments, new OrderBooks(new VendorScopedEvents(store)))
      .execute(new RecordRefundFailed('acct_test_1', 'pi_test_1', refundId, amount, '2026-11-21T14:00:00.000Z'));

  it('records a failed refund, with its amount', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentRefunded({ refundId: 're_test_1', amount: 500 }));

    await recordFailure('re_test_1', 500);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        ...refundFailed({ refundId: 're_test_1', amount: 500, failedAt: '2026-11-21T14:00:00.000Z' }),
      }),
    ]);
  });

  it('records nothing for a failure already recorded', async () => {
    given(
      orderPlaced(),
      orderAccepted(),
      paymentTaken(),
      paymentRefunded({ refundId: 're_test_1', amount: 500 }),
      refundFailed({ refundId: 're_test_1', amount: 500 }),
    );

    await recordFailure('re_test_1', 500);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses the failure of a refund the book hasn’t recorded, so Stripe sends it again, recording nothing', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentRefunded({ refundId: 're_test_1', amount: 500 }));

    await expect(recordFailure('re_test_2', 1350)).rejects.toThrow(UnknownRefundError);

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    ['of nothing', 0],
    ['below zero', -500],
    ['holding a fraction of a cent', 500.5],
  ])('refuses a failure of an amount %s, recording nothing', async (_, amount) => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentRefunded({ refundId: 're_test_1', amount: 500 }));

    await expect(recordFailure('re_test_1', amount)).rejects.toThrow(InvalidAmountError);

    expect(store.newEvents()).toEqual([]);
  });
});
