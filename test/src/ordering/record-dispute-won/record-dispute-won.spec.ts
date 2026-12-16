import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, OrderBooks, RecordDisputeWon, RecordDisputeWonHandler, ShownDispute, UnknownDisputeError } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { disputeWon, orderAccepted, orderBookStream, orderDisputed, orderPlaced, paymentDisputed, paymentTaken } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

describe('Record Dispute Won', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const recordDisputeWon = (disputeId: string, state: ShownDispute['state'] = 'won') => {
    payments.showDispute({ disputeId, paymentId: 'pi_test_1', amount: 1850, state });
    return new RecordDisputeWonHandler(payments, new OrderBooks(new VendorScopedEvents(store)))
      .execute(new RecordDisputeWon('acct_test_1', disputeId, '2026-12-20T09:00:00.000Z'));
  };

  it('records a dispute Stripe shows won', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentDisputed({ disputeId: 'dp_test_1' }), orderDisputed());

    await recordDisputeWon('dp_test_1');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...disputeWon({ disputeId: 'dp_test_1', wonAt: '2026-12-20T09:00:00.000Z' }) }),
    ]);
  });

  it.each([
    ['open', 'open'],
    ['lost', 'lost'],
    ['closed as an inquiry', 'inquiryClosed'],
  ] as const)('records nothing while Stripe shows the dispute %s', async (_, state) => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentDisputed({ disputeId: 'dp_test_1' }), orderDisputed());

    await recordDisputeWon('dp_test_1', state);

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing for a dispute already won', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentDisputed({ disputeId: 'dp_test_1' }), orderDisputed(), disputeWon({ disputeId: 'dp_test_1' }));

    await recordDisputeWon('dp_test_1');

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses a dispute the book hasn’t recorded opened, so Stripe sends it again, recording nothing', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken());

    await expect(recordDisputeWon('dp_test_1')).rejects.toThrow(UnknownDisputeError);

    expect(store.newEvents()).toEqual([]);
  });
});
