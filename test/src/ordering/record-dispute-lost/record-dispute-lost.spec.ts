import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, OrderBooks, RecordDisputeLost, RecordDisputeLostHandler, UnknownDisputeError } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { disputeLost, orderAccepted, orderBookStream, orderPlaced, paymentDisputed, paymentTaken } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

describe('Record Dispute Lost', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const recordDisputeLost = (disputeId: string) => {
    payments.showDispute({ disputeId, paymentId: 'pi_test_1', amount: 1850, state: 'lost' });
    return new RecordDisputeLostHandler(payments, new OrderBooks(new VendorScopedEvents(store)))
      .execute(new RecordDisputeLost('acct_test_1', disputeId, '2026-12-20T09:00:00.000Z'));
  };

  it('records a dispute Stripe shows lost, from its ID', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentDisputed({ disputeId: 'dp_test_1' }));

    await recordDisputeLost('dp_test_1');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...disputeLost({ disputeId: 'dp_test_1', lostAt: '2026-12-20T09:00:00.000Z' }) }),
    ]);
  });

  it('records nothing for a dispute already lost', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentDisputed({ disputeId: 'dp_test_1' }), disputeLost({ disputeId: 'dp_test_1' }));

    await recordDisputeLost('dp_test_1');

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses a dispute the book hasn’t recorded opened, so Stripe sends it again, recording nothing', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken());

    await expect(recordDisputeLost('dp_test_1')).rejects.toThrow(UnknownDisputeError);

    expect(store.newEvents()).toEqual([]);
  });
});
