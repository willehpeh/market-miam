import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, OrderBooks, Payments } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderPlaced, paymentDisputed, paymentTaken } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

class RecordDisputeWon {
  constructor(
    readonly accountId: string,
    readonly paymentId: string,
    readonly disputeId: string,
    readonly wonAt: string,
  ) {}
}

class RecordDisputeWonHandler {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  async execute(_command: RecordDisputeWon): Promise<void> {
    return;
  }
}

describe('Record Dispute Won', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const recordDisputeWon = (disputeId: string) =>
    new RecordDisputeWonHandler(payments, new OrderBooks(new VendorScopedEvents(store)))
      .execute(new RecordDisputeWon('acct_test_1', 'pi_test_1', disputeId, '2026-12-20T09:00:00.000Z'));

  it('records a dispute won', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentDisputed({ disputeId: 'dp_test_1' }));

    await recordDisputeWon('dp_test_1');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        type: 'DisputeWon',
        payload: {
          vendorId: 'vendor-id',
          orderId: 'order-id',
          marketId: 'market-id',
          date: '2026-11-21',
          paymentId: 'pi_test_1',
          disputeId: 'dp_test_1',
          wonAt: '2026-12-20T09:00:00.000Z',
        },
      }),
    ]);
  });
});
