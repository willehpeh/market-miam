import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, OrderBooks, Payments } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderCollected, orderPlaced, paymentTaken } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

class RecordPaymentRefunded {
  constructor(
    readonly accountId: string,
    readonly paymentId: string,
    readonly refundId: string,
    readonly amount: number,
    readonly refundedAt: string,
  ) {}
}

class RecordPaymentRefundedHandler {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute(_command: RecordPaymentRefunded): Promise<void> {
    return;
  }
}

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
        type: 'PaymentRefunded',
        payload: {
          vendorId: 'vendor-id',
          orderId: 'order-id',
          marketId: 'market-id',
          date: '2026-11-21',
          paymentId: 'pi_test_1',
          refundId: 're_test_1',
          amount: 500,
          refundedAt: '2026-11-21T12:30:00.000Z',
        },
      }),
    ]);
  });
});
