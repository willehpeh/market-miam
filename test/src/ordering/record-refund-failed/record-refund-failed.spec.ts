import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, OrderBooks, Payments } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderPlaced, paymentRefunded, paymentTaken } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

class RecordRefundFailed {
  constructor(
    readonly accountId: string,
    readonly paymentId: string,
    readonly refundId: string,
    readonly amount: number,
    readonly failedAt: string,
  ) {}
}

class RecordRefundFailedHandler {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute(_command: RecordRefundFailed): Promise<void> {
    return;
  }
}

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
        type: 'RefundFailed',
        payload: {
          vendorId: 'vendor-id',
          orderId: 'order-id',
          marketId: 'market-id',
          date: '2026-11-21',
          paymentId: 'pi_test_1',
          refundId: 're_test_1',
          amount: 500,
          failedAt: '2026-11-21T14:00:00.000Z',
        },
      }),
    ]);
  });
});
