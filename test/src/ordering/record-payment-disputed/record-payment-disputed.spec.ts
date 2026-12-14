import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, OrderBooks, Payments } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderCollected, orderPlaced, paymentTaken } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

class RecordPaymentDisputed {
  constructor(
    readonly accountId: string,
    readonly paymentId: string,
    readonly disputeId: string,
    readonly amount: number,
    readonly disputedAt: string,
  ) {}
}

class RecordPaymentDisputedHandler {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute(_command: RecordPaymentDisputed): Promise<void> {
    return;
  }
}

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
        type: 'PaymentDisputed',
        payload: {
          vendorId: 'vendor-id',
          orderId: 'order-id',
          marketId: 'market-id',
          date: '2026-11-21',
          paymentId: 'pi_test_1',
          disputeId: 'dp_test_1',
          amount: 1850,
          disputedAt: '2026-11-24T09:00:00.000Z',
        },
      }),
    ]);
  });
});
