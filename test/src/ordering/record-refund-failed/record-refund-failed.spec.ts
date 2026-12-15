import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, OrderBooks, RecordRefundFailed, RecordRefundFailedHandler, ShownRefund, UnknownRefundError } from '@market-miam/ordering';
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

  const recordFailure = (refundId: string, amount: number, state: ShownRefund['state'] = 'failed') => {
    payments.showRefund({ refundId, paymentId: 'pi_test_1', amount, state });
    return new RecordRefundFailedHandler(payments, new OrderBooks(new VendorScopedEvents(store)))
      .execute(new RecordRefundFailed('acct_test_1', refundId, '2026-11-21T14:00:00.000Z'));
  };

  it('records the failure once Stripe shows the refund failed, with its payment and amount', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentRefunded({ refundId: 're_test_1', amount: 500 }));

    await recordFailure('re_test_1', 500);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        ...refundFailed({ refundId: 're_test_1', amount: 500, failedAt: '2026-11-21T14:00:00.000Z' }),
      }),
    ]);
  });

  it('records nothing while Stripe shows the refund refunded', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentRefunded({ refundId: 're_test_1', amount: 500 }));

    await recordFailure('re_test_1', 500, 'refunded');

    expect(store.newEvents()).toEqual([]);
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
});
