import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { FindOrderForCustomer, FindOrderForCustomerHandler, InMemoryPublishedStorefronts, OrderBooks, StorefrontNotPublishedError, UnknownOrderError } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { dayClosedByHand, holdReleased, orderAccepted, orderBookStream, orderCancelled, orderCollected, orderCollectedWithoutCode, orderExpired, orderForfeitedByVendor, orderNotCollected, orderNotPlaced, orderPlaced, orderRefundedInFull, orderRefused, orderRefusedByClosing, orderWithdrawn, paymentCapturedByHand, paymentDisputed, paymentRefunded, paymentTaken } from '../order-events';

describe('Find Order For Customer', () => {
  let store: InMemoryEventStore;
  let storefronts: InMemoryPublishedStorefronts;

  beforeEach(() => {
    store = new InMemoryEventStore();
    storefronts = new InMemoryPublishedStorefronts();
    storefronts.publishAt('acme-bakery', 'vendor-id');
  });

  const find = () => findAt('2026-11-21T11:45:00.000Z');

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const findAt = (now: string) =>
    new FindOrderForCustomerHandler(storefronts, new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new FindOrderForCustomer('acme-bakery', 'market-id', '2026-11-21', 'order-id'));

  it('answers an order awaiting an answer', async () => {
    given(orderPlaced());

    expect(await find()).toEqual({ state: 'awaiting-answer' });
  });

  it('answers an order accepted, its payment not yet taken', async () => {
    given(orderPlaced(), orderAccepted());

    expect(await find()).toEqual({ state: 'accepted' });
  });

  it('answers an order paid, with its code', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken({ code: '123456' }));

    expect(await find()).toEqual({ state: 'paid', code: '123456' });
  });

  it('answers a no-show, with its code', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken({ code: '123456' }), orderNotCollected());

    expect(await find()).toEqual({ state: 'not-collected', code: '123456' });
  });

  it.each([
    ['collected', orderCollected()],
    ['collected-without-code', orderCollectedWithoutCode()],
  ])('answers an order %s, and no code', async (state, collection) => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), collection);

    expect(await find()).toEqual({ state });
  });

  it.each([
    ['refused', [orderPlaced(), orderRefused()]],
    ['cancelled', [orderPlaced(), orderCancelled()]],
    ['expired', [orderPlaced(), orderExpired()]],
    ['withdrawn', [orderPlaced(), orderWithdrawn()]],
    ['released', [orderPlaced(), holdReleased()]],
    ['captured-by-hand', [orderPlaced(), paymentCapturedByHand()]],
    ['refused-by-closing', [orderPlaced(), dayClosedByHand(), orderRefusedByClosing()]],
    ['forfeited', [orderPlaced(), orderAccepted(), paymentTaken(), orderForfeitedByVendor()]],
    ['refunded', [orderPlaced(), orderAccepted(), paymentTaken(), paymentRefunded(), orderRefundedInFull()]],
    ['disputed', [orderPlaced(), orderAccepted(), paymentTaken(), paymentDisputed()]],
  ])('answers an order ended as %s, and no code', async (state, history) => {
    given(...history);

    expect(await find()).toEqual({ state });
  });

  it('answers an order past its deadline as expired, before the sweep records it', async () => {
    given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));

    expect(await findAt('2026-11-21T11:53:00.000Z')).toEqual({ state: 'expired' });
  });

  it('answers an order not placed, with its reason', async () => {
    given(orderNotPlaced({ reason: 'sold-out' }));

    await expect(find()).resolves.toEqual({ state: 'not-placed', reason: 'sold-out' });
  });

  it('answers no code from midnight, Paris time, as the day’s key is shredded', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), orderNotCollected());

    expect(await findAt('2026-11-21T23:00:00.000Z')).toEqual({ state: 'not-collected' });
  });

  it('refuses an order the book never heard of', async () => {
    given(orderPlaced({ orderId: 'another-order-id' }));

    await expect(find()).rejects.toThrow(UnknownOrderError);
  });

  it('refuses a storefront not published', async () => {
    given(orderPlaced());

    await expect(
      new FindOrderForCustomerHandler(storefronts, new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21'))
        .execute(new FindOrderForCustomer('nobody', 'market-id', '2026-11-21', 'order-id')),
    ).rejects.toThrow(StorefrontNotPublishedError);
  });
});
