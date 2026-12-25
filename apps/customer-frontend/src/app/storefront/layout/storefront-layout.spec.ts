import { Euros } from '../../core/euros';
import { FlatPrice } from '../items/dish-price';
import { basketFor, FakeBasketFacade } from '../basket/fake.basket.facade';
import { FakeStorefrontFacade, storefrontOf } from '../fake.storefront.facade';
import { PublishedStorefrontViewModel, StorefrontViewModel } from '../storefront-view-model';
import { FakePageStatus } from '../../core/fake.page-status';
import { StorefrontLayoutPageObject } from './storefront-layout.page-object';

const CHEZ_MARIE: PublishedStorefrontViewModel = {
  status: 'published',
  editeur: null,
  vatExempt: false,
  name: 'Chez Marie',
  description: '',
  phone: '0102030405',
  coverReference: null,
  socialImageUrl: null,
  items: [],
  upcomingMarkets: [
    {
      marketId: 'belleville',
      date: '2026-06-23',
      weekday: 'mar.',
      day: '23',
      month: 'juin',
      marketName: 'Marché de Belleville',
      hours: '7h – 14h30',
      address: 'Boulevard de Belleville, 75011 Paris',
      cancelled: false,
      inProgress: true, place: '', closesAt: '', town: '', fullDate: '', opensToday: false,
      items: [
        { itemId: 'bourguignon', name: 'Bœuf bourguignon', description: '', allergens: '', photo: null, price: new FlatPrice(Euros.ofCents(1300)) },
        { itemId: 'tatin', name: 'Tarte tatin', description: '', allergens: '', photo: null, price: new FlatPrice(Euros.ofCents(650)) },
      ],
    },
  ],
};

describe('StorefrontLayout', () => {
  function open(view: StorefrontViewModel | null, basket = new FakeBasketFacade()): Promise<StorefrontLayoutPageObject> {
    return StorefrontLayoutPageObject.render({ storefront: storefrontOf(view), basket });
  }

  it('shows a coming-soon message with the vendor name for an unpublished storefront', async () => {
    const page = await open({ status: 'coming-soon', name: 'Chez Demo' });

    expect(page.comingSoonNotice()).toBeInTheDocument();
    expect(page.vendorName()).toHaveTextContent('Chez Demo');
  });

  it('shows a not-found message when there is no storefront', async () => {
    const page = await open(null);

    expect(page.notFoundNotice()).toBeInTheDocument();
  });

  it('answers the page as not found when there is no storefront', async () => {
    const status = new FakePageStatus();

    await StorefrontLayoutPageObject.render({ storefront: storefrontOf(null), status });

    expect(status.saidNotFound()).toBe(true);
  });

  it.each<[string, () => FakeStorefrontFacade]>([
    ['published', () => storefrontOf(CHEZ_MARIE)],
    ['coming soon', () => storefrontOf({ status: 'coming-soon', name: 'Chez Demo' })],
    ['still being asked for', () => {
      const storefront = new FakeStorefrontFacade();
      storefront.answerLater();
      return storefront;
    }],
  ])('does not answer the page as not found for a storefront %s', async (_state, storefront) => {
    const status = new FakePageStatus();

    await StorefrontLayoutPageObject.render({ storefront: storefront(), status });

    expect(status.saidNotFound()).toBe(false);
  });

  it('waits for a storefront still being asked for, never saying it was not found', async () => {
    const storefront = new FakeStorefrontFacade();
    storefront.answerLater();

    const page = await StorefrontLayoutPageObject.render({ storefront });

    expect(page.queryNotFoundNotice()).toBeNull();
    expect(page.queryLoading()).toBeInTheDocument();
  });

  it('shows the basket link, with its dishes and their total, while a dish is in the basket', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'bourguignon', quantity: 2 });

    const page = await open(CHEZ_MARIE, basket);

    expect(page.basketLink()).toHaveAccessibleName('Panier : 2 plats, 26,00 €');
    expect(page.basketLink()).toHaveTextContent('Voir le panier');
    expect(page.basketLink()).toHaveTextContent('26,00 €');
  });

  it('keeps a plain Panier link while every dish in the basket has sold out', async () => {
    const [market] = CHEZ_MARIE.upcomingMarkets;
    const soldOut: StorefrontViewModel = {
      ...CHEZ_MARIE,
      upcomingMarkets: [{ ...market, items: market.items.map((item) => ({ ...item, soldOut: true })) }],
    };
    const basket = basketFor(soldOut);
    basket.add({ itemId: 'bourguignon', quantity: 1 });

    const page = await open(soldOut, basket);

    expect(page.basketLink()).toBeInTheDocument();
  });

  it('shows no basket link while the basket is empty', async () => {
    const page = await open(CHEZ_MARIE, basketFor(CHEZ_MARIE));

    expect(page.queryBasketLink()).not.toBeInTheDocument();
  });

  it('names a single dish in the singular on the basket link', async () => {
    const basket = basketFor(CHEZ_MARIE);
    basket.add({ itemId: 'tatin', quantity: 1 });

    const page = await open(CHEZ_MARIE, basket);

    expect(page.basketLink()).toHaveAccessibleName('Panier : 1 plat, 6,50 €');
  });
});
