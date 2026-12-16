import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, OrderBooks, RecordHoldReleased, RecordHoldReleasedHandler } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { holdReleased, orderAccepted, orderBookStream, orderNotPlaced, orderPlaced, orderRefused } from '../order-events';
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

  it('records the release of a refused order’s hold', async () => {
    given(orderPlaced(), orderRefused());

    await recordHoldReleased();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...holdReleased({ releasedAt: '2026-11-21T11:45:07.000Z' }) }),
    ]);
  });

  it('records the release of the hold of an order not placed', async () => {
    given(orderNotPlaced());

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
    given(orderPlaced(), orderRefused(), holdReleased());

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
      expect.objectContaining({
        streamId: orderBookStream(),
        type: 'OrderReleased',
        payload: {
          vendorId: 'vendor-id',
          orderId: 'order-id',
          marketId: 'market-id',
          date: '2026-11-21',
          paymentId: 'pi_test_1',
          releasedAt: '2026-11-21T11:45:07.000Z',
        },
      }),
    ]);
  });
});
