import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, OrderBooks, RecordHoldReleased, RecordHoldReleasedHandler } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import {
  dayClosedByHand,
  holdReleased,
  orderAccepted,
  orderBookStream,
  orderCancelled,
  orderExpired,
  orderNotPlaced,
  orderPlaced,
  orderRefusedByClosing,
  orderReleased,
  orderWithdrawn,
  orderRefusedForSoldOutDish
} from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

describe('Record Hold Released', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const recordHoldReleased = () =>
    new RecordHoldReleasedHandler(payments, new OrderBooks(new VendorScopedEvents(store)))
      .execute(new RecordHoldReleased('acct_test_1', 'pi_test_1', '2026-11-21T11:45:07.000Z'));

  it.each([
    ['refused', [orderPlaced(), orderRefusedForSoldOutDish()]],
    ['cancelled', [orderPlaced(), orderCancelled()]],
    ['expired', [orderPlaced(), orderExpired()]],
    ['withdrawn', [orderPlaced(), orderWithdrawn()]],
    ['refused by closing', [orderPlaced(), dayClosedByHand(), orderRefusedByClosing()]],
    ['not placed', [orderNotPlaced()]],
  ])('records only the release of the hold of an order %s', async (_, history) => {
    given(...history);

    await recordHoldReleased();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...holdReleased({ releasedAt: '2026-11-21T11:45:07.000Z' }) }),
    ]);
  });

  it('records nothing for an order the book never placed', async () => {
    given(orderPlaced({ orderId: 'another-order-id', paymentId: 'pi_test_another' }));

    await expect(recordHoldReleased()).resolves.toBeUndefined();

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing when Stripe sends the release again', async () => {
    given(orderPlaced(), orderRefusedForSoldOutDish(), holdReleased());

    await recordHoldReleased();

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    ['awaiting an answer', [orderPlaced()]],
    ['accepted', [orderPlaced(), orderAccepted()]],
  ])('records the release of the hold of an order %s, and the order released', async (_, history) => {
    given(...history);

    await recordHoldReleased();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...holdReleased({ releasedAt: '2026-11-21T11:45:07.000Z' }) }),
      expect.objectContaining({ streamId: orderBookStream(), ...orderReleased({ releasedAt: '2026-11-21T11:45:07.000Z' }) }),
    ]);
  });
});
