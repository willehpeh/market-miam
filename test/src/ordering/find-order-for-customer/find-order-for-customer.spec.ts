import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { FindOrderForCustomer, FindOrderForCustomerHandler, InMemoryPublishedStorefronts, OrderBooks } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderCollected, orderCollectedWithoutCode, orderNotCollected, orderPlaced, paymentTaken } from '../order-events';

describe('Find Order For Customer', () => {
  let store: InMemoryEventStore;
  let storefronts: InMemoryPublishedStorefronts;

  beforeEach(() => {
    store = new InMemoryEventStore();
    storefronts = new InMemoryPublishedStorefronts();
    storefronts.publishAt('acme-bakery', 'vendor-id');
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const find = () =>
    new FindOrderForCustomerHandler(storefronts, new OrderBooks(new VendorScopedEvents(store)))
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
});
