import { Euros } from '../core/euros';
import { FlatPrice, HiddenPrice, PricePerVariant } from './items/dish-price';
import { screen, within } from '@testing-library/angular';
import { basketFor, FakeBasketFacade } from './basket/fake.basket.facade';
import { ItemSheetPageObject } from './items/item-sheet.page-object';
import { storefrontOf } from './fake.storefront.facade';
import { FakeOrderingFacade } from './ordering/fake.ordering.facade';
import { featuredMarket, StorefrontViewModel } from './storefront-view-model';
import { StorefrontPageObject } from './storefront-page.page-object';

const PIZZA_FORMATS = [
  { id: 'margherita-id', name: 'Margherita', description: '', price: Euros.ofCents(900) },
  { id: 'pepperoni-id', name: 'Pepperoni', description: 'épicée', price: Euros.ofCents(1200) },
];

const ACME: StorefrontViewModel = {
  status: 'published',
  editeur: null,
  vatExempt: false,
  name: 'Acme Bakery',
  description: 'Fresh bread daily',
  phone: '0102030405',
  coverReference: null,
  socialImageUrl: null,
  items: [
    {
      itemId: 'item-1',
      name: 'Bœuf bourguignon',
      description: 'Mijoté 7 heures',
      allergens: '',
      price: new HiddenPrice(),
      photo: {
        src: 'https://cdn.test/photo/item-1',
        srcset: 'https://cdn.test/photo/item-1 800w, https://cdn.test/photo/item-1-big 1600w',
      },
    },
    {
      itemId: 'item-2',
      name: 'Tarte tatin',
      description: 'Aux pommes',
      allergens: '',
      price: new HiddenPrice(),
      photo: null,
    },
  ],
  upcomingMarkets: [
    { marketId: 'saint-antoine', date: '2026-06-18', weekday: 'JEU', day: '18', month: 'JUIN', marketName: 'Marché Saint-Antoine', hours: '8h – 13h30', address: 'Quai Saint-Antoine, Lyon', cancelled: false, inProgress: false, place: '', closesAt: '', town: '', fullDate: '', opensToday: false, items: [] },
    { marketId: 'croix-rousse', date: '2026-06-23', weekday: 'MAR', day: '23', month: 'JUIN', marketName: 'Marché de la Croix-Rousse', hours: '8h – 13h', address: 'Lyon', cancelled: true, inProgress: false, place: '', closesAt: '', town: '', fullDate: '', opensToday: false, items: [] },
  ],
};

const ACME_LIVE_AT_SAINT_ANTOINE: StorefrontViewModel = {
  ...ACME,
  upcomingMarkets: [
    {
      ...ACME.upcomingMarkets[0],
      inProgress: true, place: '', closesAt: '', town: '', fullDate: '', opensToday: false,
      items: [
        { ...ACME.items[0], price: new FlatPrice(Euros.ofCents(1300)) },
        { ...ACME.items[1], price: new FlatPrice(Euros.ofCents(650)) },
      ],
    },
  ],
};

const ACME_SOLD_OUT_OF_BOURGUIGNON: StorefrontViewModel = {
  ...ACME,
  upcomingMarkets: [
    { ...ACME.upcomingMarkets[0], inProgress: true, place: '', closesAt: '', town: '', fullDate: '', opensToday: false, items: [{ ...ACME.items[0], price: new FlatPrice(Euros.ofCents(1300)), soldOut: true }] },
  ],
};

const ACME_LIVE_WITH_PIZZA_BY_FORMAT: StorefrontViewModel = {
  ...ACME,
  upcomingMarkets: [
    {
      ...ACME.upcomingMarkets[0],
      inProgress: true, place: '', closesAt: '', town: '', fullDate: '', opensToday: false,
      items: [
        {
          itemId: 'pizza',
          name: 'Pizza',
          description: 'Au feu de bois',
          price: new PricePerVariant(PIZZA_FORMATS),
          variants: PIZZA_FORMATS,
          allergens: '',
          photo: null,
        },
      ],
    },
  ],
};

const withPizzaInOneFormat = (): StorefrontViewModel => {
  const market = ACME_LIVE_WITH_PIZZA_BY_FORMAT.upcomingMarkets[0];
  const [pizza] = market.items;
  const variants = [PIZZA_FORMATS[1]];
  return { ...ACME_LIVE_WITH_PIZZA_BY_FORMAT, upcomingMarkets: [{ ...market, items: [{ ...pizza, price: new PricePerVariant(variants), variants }] }] };
};

const withPizzaSoldOutIn = (format: string): StorefrontViewModel => {
  const market = ACME_LIVE_WITH_PIZZA_BY_FORMAT.upcomingMarkets[0];
  const [pizza] = market.items;
  const variants = PIZZA_FORMATS.map((each) => ({ ...each, soldOut: each.id === format }));
  return { ...ACME_LIVE_WITH_PIZZA_BY_FORMAT, upcomingMarkets: [{ ...market, items: [{ ...pizza, price: new PricePerVariant(variants), variants }] }] };
};

const ACME_BOURGUIGNON_OFF_THE_MENU: StorefrontViewModel = {
  ...ACME,
  upcomingMarkets: [
    { ...ACME.upcomingMarkets[0], inProgress: true, place: '', closesAt: '', town: '', fullDate: '', opensToday: false, items: [{ ...ACME.items[1], price: new FlatPrice(Euros.ofCents(650)) }] },
  ],
};

describe('StorefrontPage', () => {
  // The page renders whatever the store holds; how the store comes by it is its own spec.
  function open(
    view: StorefrontViewModel | null,
    ordering = new FakeOrderingFacade(),
    basket = basketFor(view),
  ): Promise<StorefrontPageObject> {
    return StorefrontPageObject.render({ storefront: storefrontOf(view), ordering, basket });
  }

  it('renders the vendor name, description and phone for a published storefront', async () => {
    const page = await open(ACME);

    expect(page.vendorName()).toHaveTextContent('Acme Bakery');
    expect(page.description('Fresh bread daily')).toBeInTheDocument();
    expect(page.phone()).toHaveTextContent('0102030405');
  });

  // jsdom lays nothing out, so the class is the only observable trace of the behaviour.
  it('keeps the paragraph breaks a vendor typed into their description', async () => {
    const page = await open({
      ...ACME,
      description: 'Pains au levain, farine bio.\n\nCuisson au feu de bois.',
    });

    const description = page.description(/Pains au levain/);
    expect(description.textContent).toContain('\n\n');
    expect(description.className).toContain('whitespace-pre-line');
  });

  // Sold-out greys in place, as text (decisions 7, 20): no re-sorting under a reader's
  // thumb, never colour alone, and the row stays tappable.
  it('greys a sold-out dish in place, saying so in text', async () => {
    const page = await open({
      ...ACME,
      upcomingMarkets: [{
        ...ACME.upcomingMarkets[0],
        inProgress: true, place: '', closesAt: '', town: '', fullDate: '', opensToday: false,
        items: [{ ...ACME.items[0], soldOut: true }, { ...ACME.items[1], soldOut: false }],
      }],
    });

    expect(page.menu()).toHaveTextContent('Épuisé');
    expect(page.dishes()).toEqual([page.dish('Bœuf bourguignon'), page.dish('Tarte tatin')]);
    expect(page.dish('Bœuf bourguignon')).toBeEnabled();
  });

  // Scoped to the list, not the section (decision 20): anything wider re-announces the
  // labels around the rows the refresh greys.
  it('keeps the featured menu a polite live region', async () => {
    const page = await open({
      ...ACME,
      upcomingMarkets: [{ ...ACME.upcomingMarkets[0], items: [ACME.items[0]] }],
    });

    expect(page.menu()).toHaveAttribute('aria-live', 'polite');
  });

  it('credits Market Miam in the footer with a link to the homepage', async () => {
    const page = await open(ACME);

    expect(page.footerCredit()).toHaveTextContent('Vitrine mijotée par');
    expect(page.footerCreditLink()).toHaveAttribute('href', 'https://marketmiam.fr');
    expect(page.footerCreditLink()).toHaveTextContent('Market Miam');
  });

  // The carte is a page of its own: this one is "should I go", the carte is "what can they
  // make". Listing both left the page repeating every item it had already shown.
  it('points to the carte instead of listing it', async () => {
    const page = await open(ACME);

    expect(page.carteLink()).toHaveAttribute('href', '/carte');
    expect(page.carteLink()).toHaveTextContent('Notre carte');
    expect(page.queryMenu()).not.toBeInTheDocument();
    expect(screen.queryByText('Bœuf bourguignon')).not.toBeInTheDocument();
  });

  it('says the next market in its status, and lists the one after it, flagging a cancelled one', async () => {
    const page = await open({
      ...ACME,
      upcomingMarkets: [{ ...ACME.upcomingMarkets[0], fullDate: 'jeudi 18 juin', town: 'Lyon' }, ACME.upcomingMarkets[1]],
    });

    expect(page.queryStatus()).toHaveTextContent('jeudi 18 juin');
    expect(page.queryStatus()).toHaveTextContent('8h – 13h30');
    expect(page.queryStatus()).toHaveTextContent('Marché Saint-Antoine');
    expect(page.laterMarketsHeading()).toBeInTheDocument();
    expect(page.laterMarkets()[0]).toHaveTextContent('Marché de la Croix-Rousse');
    expect(page.laterMarkets()[0]).toHaveTextContent('Annulé');
  });

  // The day's offering belongs above the way into the carte: it is what a customer can
  // actually buy on the next market day, and the carte is everything the vendor ever makes.
  it('leads with the next market\'s menu, above the carte', async () => {
    const page = await open({
      ...ACME,
      upcomingMarkets: [
        { ...ACME.upcomingMarkets[0], items: [ACME.items[0]] },
        ACME.upcomingMarkets[1],
      ],
    });

    expect(page.menu().compareDocumentPosition(page.carteLink()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('lists a later market\'s planned dishes inside its own row, unpriced', async () => {
    const page = await open({
      ...ACME,
      upcomingMarkets: [ACME.upcomingMarkets[0], { ...ACME.upcomingMarkets[1], items: [ACME.items[1]] }],
    });

    const [later] = page.laterMarkets();
    expect(later).toHaveTextContent('Tarte tatin');
    expect(later).not.toHaveTextContent('€');
  });

  // The card draws no room for a price it was not given. Which menus carry one is the view
  // model's rule — only the featured market's — and this is the half that has to hold
  // whatever that rule becomes.
  it('draws no price on a menu it was given none for', async () => {
    const page = await open({
      ...ACME,
      upcomingMarkets: [{ ...ACME.upcomingMarkets[0], items: [ACME.items[1]] }],
    });

    expect(page.menu()).toHaveTextContent('Tarte tatin');
    expect(page.menu()).not.toHaveTextContent('€');
  });

  it('quotes the price it is given on the featured market', async () => {
    const page = await open({
      ...ACME,
      upcomingMarkets: [
        { ...ACME.upcomingMarkets[0], items: [{ ...ACME.items[1], price: new FlatPrice(Euros.ofCents(750)) }] },
      ],
    });

    expect(page.menu()).toHaveTextContent('7,50 €');
  });

  it("says TVA does not apply beside the featured market's prices under the franchise en base", async () => {
    await open({
      ...ACME,
      vatExempt: true,
      upcomingMarkets: [
        { ...ACME.upcomingMarkets[0], items: [{ ...ACME.items[1], price: new FlatPrice(Euros.ofCents(750)) }] },
      ],
    });

    expect(screen.getByText(/TVA non applicable, art\. 293 B du CGI/)).toBeInTheDocument();
  });

  it('says nothing about TVA where the featured market quotes no price', async () => {
    await open({ ...ACME, vatExempt: true });

    expect(screen.queryByText(/293 B/)).not.toBeInTheDocument();
  });

  // The card at the top and the first card of the list were the same market a screen apart —
  // identical down to the pixel on a day with no menu planned. tmp/too-much.png.
  it('lists only the markets after the one it leads with', async () => {
    const page = await open(ACME);

    expect(page.laterMarkets()).toHaveLength(1);
    expect(page.laterMarkets()[0]).toHaveTextContent('Marché de la Croix-Rousse');
    expect(page.laterMarkets()[0]).not.toHaveTextContent('Marché Saint-Antoine');
  });

  it('says nothing about later markets when the vendor has only the next one', async () => {
    const page = await open({ ...ACME, upcomingMarkets: [ACME.upcomingMarkets[0]] });

    expect(page.queryStatus()).toBeInTheDocument();
    expect(page.queryLaterMarketsHeading()).not.toBeInTheDocument();
  });

  // The day's menu is browsable like the carte, not a price list: same cards, same sheet.
  // Only the featured card goes this far — repeating full cards for every upcoming market
  // would bury the page.
  it('says on a dish\'s row how many are in the basket, with no count on a dish not in it', async () => {
    const basket = basketFor(ACME_LIVE_AT_SAINT_ANTOINE);
    basket.add({ itemId: 'item-1', quantity: 2 });

    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true), basket);

    expect(page.dish('Bœuf bourguignon')).toHaveAccessibleDescription(/2/);
    expect(page.dish('Tarte tatin')).not.toHaveAccessibleDescription(/\d/);
  });

  it('offers, on the row of a dish not in the basket, to add it while the storefront takes orders', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true));

    expect(page.dish('Tarte tatin')).toHaveAccessibleDescription();
  });

  it('offers nothing to add on the row of a dish sold out', async () => {
    const page = await open(ACME_SOLD_OUT_OF_BOURGUIGNON, new FakeOrderingFacade(true));

    expect(page.dish('Bœuf bourguignon')).not.toHaveAccessibleDescription();
  });

  it('offers nothing to add on a dish’s row while the storefront takes no orders', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(false));

    expect(page.dish('Tarte tatin')).not.toHaveAccessibleDescription();
  });

  it('leads to the basket from beside the menu once a dish is in it', async () => {
    const basket = basketFor(ACME_LIVE_AT_SAINT_ANTOINE);
    basket.add({ itemId: 'item-1', quantity: 2 });

    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true), basket);

    expect(page.linksToTheBasket()).toHaveLength(1);
  });

  it('shows nothing in a photo\'s place on the row of a dish without one', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE);

    expect(page.queryPictureOf('Tarte tatin')).toBeNull();
  });

  it('puts the stall\'s status above the menu, and its description under it', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE);
    const status = page.queryStatus();
    const description = page.queryDescription('Fresh bread daily');

    expect(status && status.compareDocumentPosition(page.menu()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(description && page.menu().compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('lists each later market as a row that opens on its planned dishes, saying when one is cancelled', async () => {
    const page = await open({
      ...ACME,
      upcomingMarkets: [ACME.upcomingMarkets[0], { ...ACME.upcomingMarkets[1], items: [ACME.items[1]] }],
    });

    const [later] = page.laterMarkets();

    expect(page.laterMarkets()).toHaveLength(1);
    expect(later).toHaveTextContent('Marché de la Croix-Rousse');
    expect(later).toHaveTextContent('Annulé');
    expect(later).toHaveTextContent('Tarte tatin');
  });

  it('opens the item sheet from an item on the next market\'s menu', async () => {
    const page = await open({
      ...ACME,
      upcomingMarkets: [{ ...ACME.upcomingMarkets[0], items: [ACME.items[0]] }],
    });

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.dialog().open).toBe(true);
    expect(sheet.dialog()).toHaveTextContent('Mijoté 7 heures');
  });

  it('folds a long description on the item sheet, until the customer asks to read more', async () => {
    const long = 'Pliés à la main chaque matin, farce de bœuf aux épices douces, coriandre fraîche et oignons nouveaux. Servis tièdes avec notre sauce pimentée maison.';
    const page = await open({
      ...ACME,
      upcomingMarkets: [{ ...ACME.upcomingMarkets[0], items: [{ ...ACME.items[0], description: long }] }],
    });
    const sheet = page.openDish('Bœuf bourguignon');
    const folded = sheet.queryButton('Lire la suite');

    folded?.click();
    page.detectChanges();

    expect([folded !== null, sheet.queryButton('Lire la suite')]).toEqual([true, null]);
  });

  it('offers a button to close the item sheet', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE);

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.queryCloseButton()).toBeInTheDocument();
  });

  it('closes the item sheet from its close button', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE);
    const sheet = page.openDish('Bœuf bourguignon');

    await sheet.pressClose().afterClosing();

    expect(sheet.dialog().open).toBe(false);
  });

  it('keeps the add button in the item sheet\'s actions, apart from what scrolls', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true));

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.queryActions()).toContainElement(sheet.addButton());
    expect(sheet.scroller()).not.toContainElement(sheet.addButton());
  });

  it('offers to add a dish from the menu to the basket while the storefront takes orders', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true));

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.button('Ajouter au panier · 13,00 €')).toBeInTheDocument();
  });

  it('offers a quantity of 1 for a dish while the storefront takes orders', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true));

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.quantity()).toHaveTextContent('1');
  });

  it('raises the quantity by one with +', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true));
    const sheet = page.openDish('Bœuf bourguignon');

    sheet.increaseQuantity();

    expect(sheet.quantity()).toHaveTextContent('2');
  });

  it('lowers the quantity by one with −', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true));
    page.openDish('Bœuf bourguignon').raiseQuantityTo(2);

    page.sheet().decreaseQuantity();

    expect(page.sheet().quantity()).toHaveTextContent('1');
  });

  it('keeps − within reach at 1 but unavailable, so the quantity stays at 1', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true));
    const sheet = page.openDish('Bœuf bourguignon');

    sheet.decreaseQuantity();

    expect(sheet.quantity()).toHaveTextContent('1');
    expect(sheet.decreaseQuantityButton()).toBeEnabled();
    expect(sheet.decreaseQuantityButton()).toHaveAttribute('aria-disabled', 'true');
  });

  it('opens another dish at a quantity of 1', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true));
    page.openDish('Bœuf bourguignon').raiseQuantityTo(3);
    await page.sheet().pressBackdrop();

    page.openDish('Tarte tatin');

    expect(page.sheet().quantity()).toHaveTextContent('1');
  });

  it('adds nothing and alerts when Ajouter would take the basket over its cap', async () => {
    const basket = basketFor(ACME_LIVE_AT_SAINT_ANTOINE);
    basket.add({ itemId: 'item-1', quantity: 9 });
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true), basket);

    page.openDish('Tarte tatin').addToBasket();

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(basket.dishCount()).toBe(9);
  });

  it('warns, before Ajouter is pressed, that adding would take the basket over its cap', async () => {
    const basket = basketFor(ACME_LIVE_AT_SAINT_ANTOINE);
    basket.add({ itemId: 'item-1', quantity: 9 });
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true), basket);

    const sheet = page.openDish('Tarte tatin');

    expect(sheet.addButton()).toHaveAccessibleDescription();
  });

  it("leaves a line unchanged and alerts when + would take the basket over its cap", async () => {
    const basket = basketFor(ACME_LIVE_AT_SAINT_ANTOINE);
    basket.add({ itemId: 'item-1', quantity: 9 });
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true), basket);

    const sheet = page.openDish('Bœuf bourguignon').increaseQuantity();

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(sheet.quantity()).toHaveTextContent('9');
    expect(basket.dishCount()).toBe(9);
  });

  it("warns, before a line's + is pressed, that raising it would take the basket over its cap", async () => {
    const basket = basketFor(ACME_LIVE_AT_SAINT_ANTOINE);
    basket.add({ itemId: 'item-1', quantity: 9 });
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true), basket);

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.increaseButton()).toHaveAccessibleDescription();
  });

  it('keeps the quantity to add and alerts when + would take the basket over its cap', async () => {
    const basket = basketFor(ACME_LIVE_AT_SAINT_ANTOINE);
    basket.add({ itemId: 'item-1', quantity: 8 });
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true), basket);

    const sheet = page.openDish('Tarte tatin').increaseQuantity().increaseQuantity();

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(sheet.quantity()).toHaveTextContent('2');
  });

  it('warns again without alerting once a line comes back to the cap', async () => {
    const basket = basketFor(ACME_LIVE_AT_SAINT_ANTOINE);
    basket.add({ itemId: 'item-1', quantity: 9 });
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true), basket);
    const sheet = page.openDish('Bœuf bourguignon').increaseQuantity().decreaseQuantity();

    sheet.increaseQuantity();

    expect(sheet.increaseButton()).toHaveAccessibleDescription();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says the market has ended and the basket was emptied, once orders stop', async () => {
    const basket = basketFor(ACME_LIVE_AT_SAINT_ANTOINE);
    basket.add({ itemId: 'item-1', quantity: 1 });
    basket.ordersStop();

    await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(), basket);

    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  describe('a dish already in the basket', () => {
    let basket: FakeBasketFacade;

    beforeEach(() => {
      basket = basketFor(ACME_LIVE_AT_SAINT_ANTOINE);
    });

    async function openBourguignonInBasket(quantity: number): Promise<ItemSheetPageObject> {
      basket.add({ itemId: 'item-1', quantity });
      const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true), basket);
      return page.openDish('Bœuf bourguignon');
    }

    it("opens at its line's quantity", async () => {
      const sheet = await openBourguignonInBasket(2);

      expect(sheet.quantity()).toHaveTextContent('2');
    });

    it('changes its line with +', async () => {
      const sheet = await openBourguignonInBasket(2);

      sheet.increaseQuantity();

      expect(basket.lines().map((line) => [line.name, line.quantity])).toEqual([['Bœuf bourguignon', 3]]);
    });

    it("says it is in the basket, with its line's total", async () => {
      const sheet = await openBourguignonInBasket(2);

      expect(sheet.queryActions()).toHaveTextContent('Dans votre panier · 26,00 €');
    });

    it('offers nothing to add', async () => {
      const sheet = await openBourguignonInBasket(2);

      expect(sheet.queryButton(/^Ajouter au panier/)).not.toBeInTheDocument();
    });

    it('removes its line from the basket with the bin at 1', async () => {
      const sheet = await openBourguignonInBasket(1);

      await sheet.removeFromBasket().afterClosing();

      expect(basket.lines()).toEqual([]);
    });

    it('keeps its line until the sheet has closed', async () => {
      const sheet = await openBourguignonInBasket(1);

      sheet.removeFromBasket();

      expect(basket.lines().map((line) => [line.name, line.quantity])).toEqual([['Bœuf bourguignon', 1]]);
    });

    it('closes the sheet once the bin removes its line', async () => {
      const sheet = await openBourguignonInBasket(1);

      sheet.removeFromBasket();

      expect(sheet.dialog().open).toBe(false);
    });
  });

  it('keeps the quantity chosen when the storefront refreshes', async () => {
    const storefront = storefrontOf(ACME_LIVE_AT_SAINT_ANTOINE);
    const page = await StorefrontPageObject.render({ storefront, ordering: new FakeOrderingFacade(true) });
    page.openDish('Bœuf bourguignon').raiseQuantityTo(3);

    storefront.refreshedTo({
      ...ACME_LIVE_AT_SAINT_ANTOINE,
      upcomingMarkets: ACME_LIVE_AT_SAINT_ANTOINE.upcomingMarkets.map((market) => ({ ...market, items: market.items.map((item) => ({ ...item })) })),
    });
    page.detectChanges();

    expect(page.sheet().quantity()).toHaveTextContent('3');
  });

  it('closes the sheet once its dish is added to the basket', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true));
    const sheet = page.openDish('Bœuf bourguignon').raiseQuantityTo(2);

    sheet.addToBasket();

    expect(sheet.dialog().open).toBe(false);
  });

  it('puts the dish in the basket at the quantity chosen', async () => {
    const basket = basketFor(ACME_LIVE_AT_SAINT_ANTOINE);
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true), basket);

    await page.openDish('Bœuf bourguignon').raiseQuantityTo(2).addToBasket().afterClosing();

    expect(basket.lines().map((line) => [line.name, line.quantity])).toEqual([['Bœuf bourguignon', 2]]);
  });

  it('leaves the basket as it is until the sheet has closed, so the sheet keeps its ending as it slides away', async () => {
    const basket = basketFor(ACME_LIVE_AT_SAINT_ANTOINE);
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true), basket);

    page.openDish('Bœuf bourguignon').addToBasket();

    expect(basket.lines()).toEqual([]);
  });

  it.each([
    { dish: 'Bœuf bourguignon', quantity: 2, total: '26,00 €' },
    { dish: 'Tarte tatin', quantity: 3, total: '19,50 €' },
  ])('names on its button the total for the quantity chosen: $quantity × $dish', async ({ dish, quantity, total }) => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true));
    const sheet = page.openDish(dish);

    sheet.raiseQuantityTo(quantity);

    expect(sheet.button(`Ajouter au panier · ${total}`)).toBeInTheDocument();
  });

  it('names on its row the one format of a dish the day offers in one format alone', async () => {
    const page = await open(withPizzaInOneFormat(), new FakeOrderingFacade(true));

    expect(page.dish('Pizza')).toHaveTextContent('Pepperoni');
  });

  it('opens a dish offered in one format alone with that format chosen, ready to add', async () => {
    const page = await open(withPizzaInOneFormat(), new FakeOrderingFacade(true));

    const sheet = page.openDish('Pizza');

    expect(sheet.formatChoice('Pepperoni')).toBeChecked();
    expect(sheet.button('Ajouter au panier · 12,00 €')).toBeInTheDocument();
  });

  it('asks to choose a format, before one is chosen, in place of the quantity and the add button', async () => {
    const page = await open(ACME_LIVE_WITH_PIZZA_BY_FORMAT, new FakeOrderingFacade(true));

    const sheet = page.openDish('Pizza');

    expect(sheet.formats()).toHaveAccessibleDescription();
    expect(sheet.queryButton(/^Ajouter au panier/)).toBeNull();
    expect(sheet.queryQuantity()).toBeNull();
  });

  it('asks no more to choose a format once one is chosen', async () => {
    const page = await open(ACME_LIVE_WITH_PIZZA_BY_FORMAT, new FakeOrderingFacade(true));
    const sheet = page.openDish('Pizza');

    sheet.chooseFormat('Pepperoni');

    expect(sheet.formats()).not.toHaveAccessibleDescription();
    expect(sheet.queryActions()).toContainElement(sheet.addButton());
  });

  it('offers to add a format once chosen, at its price', async () => {
    const page = await open(ACME_LIVE_WITH_PIZZA_BY_FORMAT, new FakeOrderingFacade(true));
    const sheet = page.openDish('Pizza');

    sheet.chooseFormat('Pepperoni');

    expect(sheet.button('Ajouter au panier · 12,00 €')).toBeInTheDocument();
  });

  it('puts the format chosen in the basket, named after it', async () => {
    const basket = basketFor(ACME_LIVE_WITH_PIZZA_BY_FORMAT);
    const page = await open(ACME_LIVE_WITH_PIZZA_BY_FORMAT, new FakeOrderingFacade(true), basket);

    await page.openDish('Pizza').chooseFormat('Pepperoni').addToBasket().afterClosing();

    expect(basket.lines().map((line) => [line.name, line.quantity])).toEqual([['Pizza · Pepperoni', 1]]);
  });

  it('puts the format chosen in the basket by its ID', async () => {
    const basket = basketFor(ACME_LIVE_WITH_PIZZA_BY_FORMAT);
    const page = await open(ACME_LIVE_WITH_PIZZA_BY_FORMAT, new FakeOrderingFacade(true), basket);

    await page.openDish('Pizza').chooseFormat('Pepperoni').addToBasket().afterClosing();

    expect(basket.lines().map((line) => line.basketLine())).toEqual([{ itemId: 'pizza', quantity: 1, variantId: 'pepperoni-id' }]);
  });

  it('says how many of a format are in the basket, under its name', async () => {
    const basket = basketFor(ACME_LIVE_WITH_PIZZA_BY_FORMAT);
    basket.add({ itemId: 'pizza', quantity: 2, variantId: 'margherita-id' });
    const page = await open(ACME_LIVE_WITH_PIZZA_BY_FORMAT, new FakeOrderingFacade(true), basket);

    const sheet = page.openDish('Pizza');

    expect(sheet.format('Margherita')).toHaveTextContent('2 dans votre panier');
  });

  it('offers no quantity for a dish by format with a format in the basket, until one is chosen', async () => {
    const basket = basketFor(ACME_LIVE_WITH_PIZZA_BY_FORMAT);
    basket.add({ itemId: 'pizza', quantity: 2, variantId: 'margherita-id' });
    const page = await open(ACME_LIVE_WITH_PIZZA_BY_FORMAT, new FakeOrderingFacade(true), basket);

    const sheet = page.openDish('Pizza');

    expect(sheet.queryQuantity()).not.toBeInTheDocument();
  });

  it("raises the chosen format's line in the basket with +", async () => {
    const basket = basketFor(ACME_LIVE_WITH_PIZZA_BY_FORMAT);
    basket.add({ itemId: 'pizza', quantity: 2, variantId: 'margherita-id' });
    const page = await open(ACME_LIVE_WITH_PIZZA_BY_FORMAT, new FakeOrderingFacade(true), basket);

    page.openDish('Pizza').chooseFormat('Margherita').increaseQuantity();

    expect(basket.lines().map((line) => [line.name, line.quantity])).toEqual([['Pizza · Margherita', 3]]);
  });

  it('forgets a format chosen but not added once the sheet is dismissed, so the dish reopens with none chosen', async () => {
    const page = await open(ACME_LIVE_WITH_PIZZA_BY_FORMAT, new FakeOrderingFacade(true));
    await page.openDish('Pizza').chooseFormat('Pepperoni').pressBackdrop();

    const sheet = page.openDish('Pizza');

    expect(sheet.queryQuantity()).not.toBeInTheDocument();
  });

  it('offers no format to choose for a dish by format sold out for the day', async () => {
    const market = ACME_LIVE_WITH_PIZZA_BY_FORMAT.upcomingMarkets[0];
    const soldOut: StorefrontViewModel = {
      ...ACME_LIVE_WITH_PIZZA_BY_FORMAT,
      upcomingMarkets: [{ ...market, items: [{ ...market.items[0], soldOut: true }] }],
    };
    const page = await open(soldOut, new FakeOrderingFacade(true));

    const sheet = page.openDish('Pizza');

    expect(sheet.formatChoices()).toEqual([]);
  });

  it('keeps a sold-out format in place, not to be chosen, described as sold out', async () => {
    const page = await open(withPizzaSoldOutIn('margherita-id'), new FakeOrderingFacade(true));

    const sheet = page.openDish('Pizza');

    expect(sheet.formatChoice('Margherita')).toBeDisabled();
    expect(sheet.formatChoice('Margherita')).toHaveAccessibleDescription(/\S/);
    expect(sheet.formatChoice('Pepperoni')).toBeEnabled();
  });

  it('offers no quantity and nothing to add for a dish sold by format, until a format can be chosen', async () => {
    const page = await open(ACME_LIVE_WITH_PIZZA_BY_FORMAT, new FakeOrderingFacade(true));

    const sheet = page.openDish('Pizza');

    expect(sheet.queryQuantity()).not.toBeInTheDocument();
    expect(sheet.queryButton(/Ajouter au panier/)).not.toBeInTheDocument();
  });

  it('keeps the quantity in the item sheet\'s actions', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(true));

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.queryActions()).toContainElement(sheet.quantity());
  });

  it('says in the item sheet\'s actions that a dish is sold out', async () => {
    const page = await open(ACME_SOLD_OUT_OF_BOURGUIGNON, new FakeOrderingFacade(true));

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.queryActions()).toHaveTextContent('épuisé');
  });

  it('gives the item sheet no actions while the storefront takes no orders', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(false));

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.queryActions()).toBeNull();
  });

  it('offers no quantity and nothing to add while the storefront takes no orders', async () => {
    const page = await open(ACME_LIVE_AT_SAINT_ANTOINE, new FakeOrderingFacade(false));

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.queryQuantity()).not.toBeInTheDocument();
    expect(sheet.queryButton(/Ajouter au panier/)).not.toBeInTheDocument();
  });

  it('says a sold-out dish is sold out for the day in its sheet, even while the storefront takes no orders', async () => {
    const page = await open(ACME_SOLD_OUT_OF_BOURGUIGNON, new FakeOrderingFacade(false));

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.dialog()).toHaveTextContent("Ce plat est épuisé pour aujourd'hui.");
  });

  it('offers nothing to add for a sold-out dish while the storefront takes orders', async () => {
    const page = await open(ACME_SOLD_OUT_OF_BOURGUIGNON, new FakeOrderingFacade(true));

    const sheet = page.openDish('Bœuf bourguignon');

    expect(sheet.queryButton('Ajouter au panier · 13,00 €')).not.toBeInTheDocument();
  });

  it('says a dish that sells out while its sheet is open is sold out, at the next refresh', async () => {
    const storefront = storefrontOf(ACME_LIVE_AT_SAINT_ANTOINE);
    const page = await StorefrontPageObject.render({ storefront, ordering: new FakeOrderingFacade(true) });
    const sheet = page.openDish('Bœuf bourguignon');

    storefront.refreshedTo(ACME_SOLD_OUT_OF_BOURGUIGNON);
    page.detectChanges();

    expect(sheet.dialog()).toHaveTextContent("Ce plat est épuisé pour aujourd'hui.");
  });

  it('keeps showing a dish taken off the menu while its sheet is open, as sold out, at the next refresh', async () => {
    const storefront = storefrontOf(ACME_LIVE_AT_SAINT_ANTOINE);
    const page = await StorefrontPageObject.render({ storefront, ordering: new FakeOrderingFacade(true) });
    const sheet = page.openDish('Bœuf bourguignon');

    storefront.refreshedTo(ACME_BOURGUIGNON_OFF_THE_MENU);
    page.detectChanges();

    expect(sheet.dialog()).toHaveTextContent('Bœuf bourguignon');
    expect(sheet.dialog()).toHaveTextContent("Ce plat est épuisé pour aujourd'hui.");
  });

  it('keeps a chosen format that sells out checked at the next refresh, offering nothing to add, saying so', async () => {
    const storefront = storefrontOf(ACME_LIVE_WITH_PIZZA_BY_FORMAT);
    const page = await StorefrontPageObject.render({ storefront, ordering: new FakeOrderingFacade(true) });
    const sheet = page.openDish('Pizza').chooseFormat('Margherita');

    storefront.refreshedTo(withPizzaSoldOutIn('margherita-id'));
    page.detectChanges();

    expect(sheet.formatChoice('Margherita')).toBeChecked();
    expect(sheet.queryButton(/Ajouter au panier/)).not.toBeInTheDocument();
    expect(sheet.queryStatus()).toBeInTheDocument();
  });

  it('gives the stepper of a format in the basket over to saying it sold out, at the next refresh', async () => {
    const storefront = storefrontOf(ACME_LIVE_WITH_PIZZA_BY_FORMAT);
    const basket = basketFor(ACME_LIVE_WITH_PIZZA_BY_FORMAT);
    basket.add({ itemId: 'pizza', quantity: 1, variantId: 'margherita-id' });
    const page = await StorefrontPageObject.render({ storefront, ordering: new FakeOrderingFacade(true), basket });
    const sheet = page.openDish('Pizza').chooseFormat('Margherita');

    storefront.refreshedTo(withPizzaSoldOutIn('margherita-id'));
    basket.menuChangesTo(featuredMarket(withPizzaSoldOutIn('margherita-id'))?.items ?? []);
    page.detectChanges();

    expect(sheet.queryQuantity()).not.toBeInTheDocument();
    expect(sheet.queryStatus()).toBeInTheDocument();
  });

  it('keeps a later market to its dishes\' names, with nothing to open a sheet', async () => {
    const page = await open({
      ...ACME,
      upcomingMarkets: [ACME.upcomingMarkets[0], { ...ACME.upcomingMarkets[1], items: [ACME.items[0]] }],
    });

    const [later] = page.laterMarkets();
    expect(within(later).queryByRole('button')).not.toBeInTheDocument();
    expect(later).toHaveTextContent('Bœuf bourguignon');
  });

  it('says nothing about a menu on a day with none planned', async () => {
    const page = await open(ACME);

    expect(page.queryMenu()).not.toBeInTheDocument();
  });

  it('says in its status that a market is under way, until when', async () => {
    const page = await open({
      ...ACME,
      upcomingMarkets: [{ ...ACME.upcomingMarkets[0], inProgress: true, closesAt: '13h30' }],
    });

    expect(page.queryStatus()).toHaveTextContent('13h30');
  });

  // The cover is the LCP element on every storefront: it must be the one image the browser
  // is told to fetch first, and its URLs are built by the loader from a bare reference.
  it('renders the cover as a priority image built by the loader', async () => {
    const page = await open({ ...ACME, coverReference: 'v7/cover' });

    const cover = page.cover();
    expect(cover.getAttribute('loading')).toBe('eager');
    expect(cover.getAttribute('fetchpriority')).toBe('high');
    expect(cover.getAttribute('src')).toContain('res.cloudinary.com/test-cloud');
    expect(cover.getAttribute('src')).toContain('c_fill,ar_16:10');
    expect(cover.getAttribute('src')).toContain('v7/cover');
  });

  it('keeps the stand-photo placeholder when the vendor has no cover', async () => {
    const page = await open(ACME);

    expect(page.queryCover()).not.toBeInTheDocument();
    expect(screen.getByText('photo du stand')).toBeInTheDocument();
  });
});
