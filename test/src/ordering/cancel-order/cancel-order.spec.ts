import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { CancelOrder, CancelOrderHandler, InMemoryPublishedStorefronts, OrderAlreadyAcceptedError, OrderBooks, OrderClosedError } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { dayClosedByHand, orderAccepted, orderBookStream, orderCancelled, orderExpired, orderPlaced, orderRefused, orderRefusedByClosing } from '../order-events';

describe('Cancel Order', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const cancelAt = (now: string) =>
    new CancelOrderHandler(new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new CancelOrder('vendor-id', 'market-id', '2026-11-21', 'order-id'));

  const cancelAtStorefront = (subdomain: string, now: string) => {
    const storefronts = new InMemoryPublishedStorefronts();
    storefronts.publishAt('acme-bakery', 'vendor-id');
    // @ts-expect-error the handler takes no storefronts until the green
    return new CancelOrderHandler(new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now), storefronts)
      .execute(new CancelOrder(subdomain, 'market-id', '2026-11-21', 'order-id'));
  };

  it('cancels an order at its storefront’s subdomain', async () => {
    given(orderPlaced());

    await cancelAtStorefront('acme-bakery', '2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderCancelled({ cancelledAt: '2026-11-21T11:45:00.000Z' }) }),
    ]);
  });

  it('cancels an order awaiting the vendor’s answer', async () => {
    given(orderPlaced());

    await cancelAt('2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderCancelled({ cancelledAt: '2026-11-21T11:45:00.000Z' }) }),
    ]);
  });

  it('refuses a cancellation once the vendor’s acceptance has reached us, recording nothing', async () => {
    given(orderPlaced(), orderAccepted());

    await expect(cancelAt('2026-11-21T11:46:00.000Z')).rejects.toThrow(OrderAlreadyAcceptedError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses a cancellation after the order’s answerBy as expired, recording nothing', async () => {
    given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));

    const cancellation = cancelAt('2026-11-21T11:53:00.000Z');

    await expect(cancellation).rejects.toThrow(OrderClosedError);
    await expect(cancellation).rejects.toMatchObject({ reason: 'expired' });

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing when the customer cancels again', async () => {
    given(orderPlaced(), orderCancelled());

    await cancelAt('2026-11-21T11:46:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    ['refused', orderRefused()],
    ['expired', orderExpired()],
  ])('refuses to cancel an order already %s, recording nothing', async (reason, ending) => {
    given(orderPlaced(), ending);

    const cancellation = cancelAt('2026-11-21T11:46:00.000Z');

    await expect(cancellation).rejects.toThrow(OrderClosedError);
    await expect(cancellation).rejects.toMatchObject({ reason });
    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to cancel an order refused by closing the day, recording nothing', async () => {
    given(orderPlaced(), dayClosedByHand(), orderRefusedByClosing());

    const cancellation = cancelAt('2026-11-21T11:46:00.000Z');

    await expect(cancellation).rejects.toThrow(OrderClosedError);
    await expect(cancellation).rejects.toMatchObject({ reason: 'refused-by-closing' });
    expect(store.newEvents()).toEqual([]);
  });
});
