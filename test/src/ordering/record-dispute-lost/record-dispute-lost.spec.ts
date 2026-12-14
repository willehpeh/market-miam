import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, OrderBooks, Payments } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderPlaced, paymentDisputed, paymentTaken } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

class RecordDisputeLost {
  constructor(
    readonly accountId: string,
    readonly paymentId: string,
    readonly disputeId: string,
    readonly lostAt: string,
  ) {}
}

class RecordDisputeLostHandler {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute(_command: RecordDisputeLost): Promise<void> {
    return;
  }
}

describe('Record Dispute Lost', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const recordDisputeLost = (disputeId: string) =>
    new RecordDisputeLostHandler(payments, new OrderBooks(new VendorScopedEvents(store)))
      .execute(new RecordDisputeLost('acct_test_1', 'pi_test_1', disputeId, '2026-12-20T09:00:00.000Z'));

  it('records a dispute lost', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentDisputed({ disputeId: 'dp_test_1' }));

    await recordDisputeLost('dp_test_1');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        type: 'DisputeLost',
        payload: {
          vendorId: 'vendor-id',
          orderId: 'order-id',
          marketId: 'market-id',
          date: '2026-11-21',
          paymentId: 'pi_test_1',
          disputeId: 'dp_test_1',
          lostAt: '2026-12-20T09:00:00.000Z',
        },
      }),
    ]);
  });
});
