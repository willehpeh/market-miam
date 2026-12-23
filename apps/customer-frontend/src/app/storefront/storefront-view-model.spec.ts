import { Euros } from '../core/euros';
import { FlatPrice, PricePerVariant } from './items/dish-price';
import { StorefrontViewModel, toViewModel } from './storefront-view-model';
import { CustomerStorefront } from './customer-storefront';

type PublishedStorefront = Extract<CustomerStorefront, { status: 'published' }>;
type Market = PublishedStorefront['upcomingMarkets'][number];

const margherita = { id: 'margherita-id', name: 'Margherita', description: '', price: Euros.ofCents(900) };
const margheritaOnSale = { ...margherita, soldOut: false };

const dish = { itemId: 'boeuf', name: 'Bourguignon', description: '', price: 1300, imageReference: '', allergens: ['gluten', 'milk'] };

const market = (date: string, marketName: string, items: Market['items']): Market => ({
  marketId: marketName,
  date,
  weekday: 'THU',
  marketName,
  town: 'Lyon',
  cancelled: false,
  inProgress: false,
  items,
  soldOutItemIds: [],
  soldOutVariantIds: {},
});

const withMarkets = (upcomingMarkets: Market[]): CustomerStorefront => ({
  status: 'published',
  editeur: null,
  name: 'Chez Test',
  description: '',
  phone: '',
  coverPhoto: null,
  cartePricesVisible: true,
  items: [],
  upcomingMarkets,
});

const EDITEUR = {
  legalName: 'Chez Marie SARL',
  address: '12 rue des Halles, 92330 Sceaux',
  siret: '73282932000074',
  contactEmail: 'contact@chez-marie.fr',
  phone: '06 12 34 56 78',
  publicationDirector: 'Marie Dupont',
  vatRegime: 'franchise',
  vatNumber: null,
  company: { legalForm: 'SARL', shareCapital: '5 000 €', registryCity: 'Nanterre', siren: '732829320' },
  mediator: { name: 'CM2C', url: 'https://www.cm2c.net' },
};

describe('toViewModel', () => {
  // INCO 1169/2011: what a dish contains, before anyone buys it. Undeclared is not "none".
  describe('allergens', () => {
    const allergensOf = (allergens: string[] | null) => {
      const view = toViewModel({ ...withMarkets([]), items: [{ ...dish, allergens }] } as CustomerStorefront) as Extract<StorefrontViewModel, { status: 'published' }>;
      return view.items[0].allergens;
    };

    it('names the allergens a dish declares, as the regulation names them', () => {
      expect(allergensOf(['gluten', 'milk', 'sulphites'])).toBe(
        'céréales contenant du gluten, lait, anhydride sulfureux et sulfites (plus de 10 mg/kg)',
      );
    });

    it('says a dish declared free of the 14 contains none of them', () => {
      expect(allergensOf([])).toBe('Aucun des 14 allergènes majeurs');
    });

    it('sends the customer to the traiteur for a dish never declared', () => {
      expect(allergensOf(null)).toBe('Renseignez-vous auprès du traiteur');
    });

    it("names them on a market day's menu too", () => {
      const view = toViewModel(withMarkets([market('2026-06-18', 'Saint-Antoine', [{ ...dish, allergens: ['eggs'] }])])) as Extract<StorefrontViewModel, { status: 'published' }>;

      expect(view.upcomingMarkets[0].items[0].allergens).toBe('œufs');
    });
  });

  it.each([
    ['MON', 'LUN'],
    ['TUE', 'MAR'],
    ['WED', 'MER'],
    ['THU', 'JEU'],
    ['FRI', 'VEN'],
    ['SAT', 'SAM'],
    ['SUN', 'DIM'],
  ])('badges a market day on %s with %s', (weekday, badge) => {
    const view = toViewModel(withMarkets([{ ...market('2026-06-18', 'Marché Saint-Antoine', []), weekday }])) as Extract<StorefrontViewModel, { status: 'published' }>;

    expect(view.upcomingMarkets[0].weekday).toBe(badge);
  });

  it("carries the vendor's éditeur block for the mentions légales", () => {
    const view = toViewModel({ ...withMarkets([]), editeur: EDITEUR } as CustomerStorefront);

    expect(view).toMatchObject({ editeur: EDITEUR });
  });

  // Art. 293 B du CGI: under the franchise en base, every price shown says TVA does not apply.
  it('marks prices as exempt from TVA under the franchise en base', () => {
    const view = toViewModel({ ...withMarkets([]), editeur: EDITEUR } as CustomerStorefront);

    expect(view).toMatchObject({ vatExempt: true });
  });

  it.each([
    { editeur: { ...EDITEUR, vatRegime: 'assujetti', vatNumber: 'FR44732829320' }, case: 'assujetti' },
    { editeur: null, case: 'with no identity yet' },
  ])('does not mark prices as exempt from TVA $case', ({ editeur }) => {
    const view = toViewModel({ ...withMarkets([]), editeur } as CustomerStorefront);

    expect(view).toMatchObject({ vatExempt: false });
  });

  it('carries no éditeur block until the vendor provides one', () => {
    const view = toViewModel(withMarkets([]));

    expect(view).toMatchObject({ editeur: null });
  });

  // The vendor's choice, and they are opted in. A carte is tied to no market, so the figure
  // it names is the catalogue's — what a dish costs before any market's own list revises it.
  it('prices a carte item when the vendor shows carte prices', () => {
    const storefront: CustomerStorefront = {
      status: 'published',
      editeur: null,
      name: 'Chez Test',
      description: '',
      phone: '',
      coverPhoto: null,
      cartePricesVisible: true,
      upcomingMarkets: [],
      items: [dish],
    };

    const view = toViewModel(storefront) as Extract<StorefrontViewModel, { status: 'published' }>;

    expect(view.items[0].price.label()).toBe('13,00 €');
  });

  it('gives a carte item no price when the vendor has hidden them', () => {
    const storefront: CustomerStorefront = {
      status: 'published',
      editeur: null,
      name: 'Chez Test',
      description: '',
      phone: '',
      coverPhoto: null,
      cartePricesVisible: false,
      upcomingMarkets: [],
      items: [{ itemId: 'boeuf', name: 'Bourguignon', description: '', price: 1300, imageReference: '', allergens: null }],
    };

    const view = toViewModel(storefront) as Extract<StorefrontViewModel, { status: 'published' }>;

    expect(view.items[0].price.label()).toBe('');
  });

  // One crop, a ladder of widths: the card and the sheet render the same candidates, so
  // opening the sheet finds the photo the card already loaded in the browser cache instead
  // of flashing the previous item while a second URL downloads.
  it('builds a single srcset ladder per item photo, shared by the card and the sheet', () => {
    const storefront: CustomerStorefront = {
      status: 'published',
      editeur: null,
      name: 'Chez Test',
      description: '',
      phone: '',
      coverPhoto: null,
      cartePricesVisible: true,
      upcomingMarkets: [],
      items: [{ itemId: 'boeuf', name: 'Bourguignon', description: '', price: 1300, imageReference: 'v1/boeuf', allergens: null }],
    };

    const view = toViewModel(storefront) as Extract<StorefrontViewModel, { status: 'published' }>;

    expect(view.items[0].photo).toEqual({
      src: 'https://res.cloudinary.com/test-cloud/image/upload/c_fill,w_800,h_600,q_auto,f_auto/v1/boeuf',
      srcset: [
        'https://res.cloudinary.com/test-cloud/image/upload/c_fill,w_400,h_300,q_auto,f_auto/v1/boeuf 400w',
        'https://res.cloudinary.com/test-cloud/image/upload/c_fill,w_800,h_600,q_auto,f_auto/v1/boeuf 800w',
        'https://res.cloudinary.com/test-cloud/image/upload/c_fill,w_1200,h_900,q_auto,f_auto/v1/boeuf 1200w',
        'https://res.cloudinary.com/test-cloud/image/upload/c_fill,w_1600,h_1200,q_auto,f_auto/v1/boeuf 1600w',
      ].join(', '),
    });
  });

  it('prices a dish with one format on sale at that format’s price, not as a starting price', () => {
    expect(new PricePerVariant([{ id: 'six', name: '6 pièces', price: Euros.ofCents(600) }]).label()).toBe('6,00 €');
  });

  // The variant dish's two figures: the dish names its cheapest as a dès, each variant
  // names its own. Same shape the featured market's menu draws, at catalogue prices.
  it('prices every variant of a carte item when prices are shown', () => {
    const storefront: CustomerStorefront = {
      status: 'published',
      editeur: null,
      name: 'Chez Test',
      description: '',
      phone: '',
      coverPhoto: null,
      cartePricesVisible: true,
      upcomingMarkets: [],
      items: [
        {
          itemId: 'pizza',
          name: 'Pizza',
          description: 'Wood-fired',
          imageReference: '',
          allergens: null,
          variants: [
            { id: 'margherita-id', name: 'Margherita', description: '', price: 900 },
            { id: 'pepperoni-id', name: 'Pepperoni', description: 'spicy', price: 1200 },
          ],
        },
      ],
    };

    const view = toViewModel(storefront) as Extract<StorefrontViewModel, { status: 'published' }>;
    const item = view.items[0];

    expect(item.price.label()).toBe('dès 9,00 €');
    expect(item.variants).toEqual([
      { id: 'margherita-id', name: 'Margherita', description: '', price: Euros.ofCents(900) },
      { id: 'pepperoni-id', name: 'Pepperoni', description: 'spicy', price: Euros.ofCents(1200) },
    ]);
  });

  it('maps each variant of a carte item, pricing none of them when prices are hidden', () => {
    const storefront: CustomerStorefront = {
      status: 'published',
      editeur: null,
      name: 'Chez Test',
      description: '',
      phone: '',
      coverPhoto: null,
      cartePricesVisible: false,
      upcomingMarkets: [],
      items: [
        {
          itemId: 'pizza',
          name: 'Pizza',
          description: 'Wood-fired',
          imageReference: '',
          allergens: null,
          variants: [
            { id: 'margherita-id', name: 'Margherita', description: '', price: 900 },
            { id: 'pepperoni-id', name: 'Pepperoni', description: 'spicy', price: 1200 },
          ],
        },
      ],
    };

    const view = toViewModel(storefront) as Extract<StorefrontViewModel, { status: 'published' }>;
    const item = view.items[0];

    expect(item.price.label()).toBe('');
    expect(item.photo).toBeNull();
    expect(item.variants).toEqual([
      { id: 'margherita-id', name: 'Margherita', description: '' },
      { id: 'pepperoni-id', name: 'Pepperoni', description: 'spicy' },
    ]);
  });

  // A market that is trading is the one place a price is unambiguous: the customer is at
  // that stall, and that stall's list is what they will be charged.
  it('prices a market day\'s menu while the market is trading', () => {
    const storefront: CustomerStorefront = {
      status: 'published',
      editeur: null,
      name: 'Chez Test',
      description: '',
      phone: '',
      coverPhoto: null,
      cartePricesVisible: true,
      items: [],
      upcomingMarkets: [
        {
          marketId: 'saint-antoine',
          date: '2026-06-18',
          weekday: 'THU',
          marketName: 'Marché Saint-Antoine',
          town: 'Lyon',
          cancelled: false,
          inProgress: true,
          items: [
            { itemId: 'boeuf', name: 'Bourguignon', description: '', price: 1300, imageReference: '', allergens: null },
            {
              itemId: 'pizza',
              name: 'Pizza',
              description: '',
              imageReference: '',
              allergens: null,
              variants: [{ id: 'margherita-id', name: 'Margherita', description: '', price: 900 }],
            },
          ],
          soldOutItemIds: ['pizza'],
          soldOutVariantIds: {},
        },
      ],
    };

    const view = toViewModel(storefront) as Extract<StorefrontViewModel, { status: 'published' }>;

    expect(view.upcomingMarkets[0].items).toEqual([
      { itemId: 'boeuf', name: 'Bourguignon', description: '', price: new FlatPrice(Euros.ofCents(1300)), photo: null, allergens: 'Renseignez-vous auprès du traiteur', soldOut: false },
      {
        itemId: 'pizza',
        name: 'Pizza',
        description: '',
        price: new PricePerVariant([margheritaOnSale]),
        photo: null,
        allergens: 'Renseignez-vous auprès du traiteur',
        variants: [margheritaOnSale],
        soldOut: true,
      },
    ]);
    // The carte carries no availability — soldOut is a market-day fact only.
    expect(view.items.every(item => item.soldOut === undefined)).toBe(true);
  });

  describe('a dish with variants on a market day', () => {
    const pizza = {
      itemId: 'pizza',
      name: 'Pizza',
      description: '',
      imageReference: '',
      allergens: null,
      variants: [
        { id: 'margherita-id', name: 'Margherita', description: '', price: 900 },
        { id: 'pepperoni-id', name: 'Pepperoni', description: '', price: 1200 },
      ],
    };
    const featuredWith = (soldOutVariantIds: Record<string, string[]>) => {
      const today: Market = { ...market('2026-06-23', 'Belleville', [pizza]), soldOutVariantIds };
      const view = toViewModel(withMarkets([today])) as Extract<StorefrontViewModel, { status: 'published' }>;
      return view.upcomingMarkets[0].items[0];
    };

    it('reads a variant sold out when the day lists it, the dish’s others on sale', () => {
      expect(featuredWith({ pizza: ['margherita-id'] }).variants).toMatchObject([
        { id: 'margherita-id', soldOut: true },
        { id: 'pepperoni-id', soldOut: false },
      ]);
    });

    it('prices the dish from the lowest of the variants still on sale', () => {
      expect(featuredWith({ pizza: ['margherita-id'] }).price.label()).toBe('dès 12,00 €');
    });

    it('prices the dish from the lowest of all its variants once every one is sold out', () => {
      expect(featuredWith({ pizza: ['margherita-id', 'pepperoni-id'] }).price.label()).toBe('dès 9,00 €');
    });
  });

  // The featured card is where the trip is decided — before leaving home, which is exactly
  // when a price is worth knowing and used to be hidden. Priced whether or not the market
  // is trading yet.
  it("prices the featured market's menu, trading or not", () => {
    const storefront = withMarkets([
      market('2026-06-18', 'Marché Saint-Antoine', [dish]),
    ]);

    const view = toViewModel(storefront) as Extract<StorefrontViewModel, { status: 'published' }>;

    expect(view.upcomingMarkets[0].inProgress).toBe(false);
    expect(view.upcomingMarkets[0].items[0].price.label()).toBe('13,00 €');
  });

  it("lets a featured dish price a basket line, for the sheet and the basket to add up", () => {
    const storefront = withMarkets([market('2026-06-18', 'Marché Saint-Antoine', [dish])]);

    const view = toViewModel(storefront) as Extract<StorefrontViewModel, { status: 'published' }>;

    expect(view.upcomingMarkets[0].items[0].price.priced({ name: 'Bourguignon' }, { itemId: 'boeuf', quantity: 2 })?.price().label()).toBe('26,00 €');
  });

  // Only the featured card. The days below it are a schedule, not a menu — pricing all five
  // puts the same catalogue on the page five times over, each with its own numbers.
  it('leaves the markets below the featured one unpriced', () => {
    const storefront = withMarkets([
      market('2026-06-18', 'Marché Saint-Antoine', [dish]),
      market('2026-06-20', 'Marché de la Croix-Rousse', [dish]),
    ]);

    const view = toViewModel(storefront) as Extract<StorefrontViewModel, { status: 'published' }>;

    expect(view.upcomingMarkets[0].items[0].price.label()).toBe('13,00 €');
    expect(view.upcomingMarkets[1].items[0].price.label()).toBe('');
  });
});
