import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import {
  CatalogueViewItem,
  FindLiveMarketDay,
  FindLiveMarketDayHandler,
  InMemoryCatalogueViews,
  InMemoryMarketPricesViews,
  InMemoryMarketScheduleViews,
  InMemoryVendorLegalIdentityViews,
  MarketScheduleView,
  VendorLegalIdentityView,
} from '@market-miam/market-days';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { available, closed, menuSet, paused, reopened, resumed, soldOut, variantSoldOut } from '../market-day-events';
import { TODAY } from '../set-market-day-menu/test-data';

const fridaysAtBelleville: MarketScheduleView = {
  scheduleId: 'schedule-1',
  marketId: 'market-1',
  market: { name: 'Marché de Belleville', codePostal: '75011', town: 'Paris' },
  startDate: '2026-01-02',
  days: [{ day: 'FRI', startTime: '08:00', endTime: '14:00' }],
  frequency: { weeks: 1 },
};

const bourguignon: CatalogueViewItem = {
  itemId: 'item-1',
  name: 'Bourguignon',
  description: '',
  price: 500,
  imageReference: '',
  allergens: null,
};

const pizza: CatalogueViewItem = {
  itemId: 'item-2',
  name: 'Pizza',
  description: '',
  imageReference: '',
  allergens: null,
  variants: [
    { id: 'margherita-id', name: 'Margherita', description: '', price: 900 },
    { id: 'pepperoni-id', name: 'Pepperoni', description: '', price: 1200 },
  ],
};

const chai: CatalogueViewItem = {
  itemId: 'item-3',
  name: 'Chaï',
  description: '',
  price: 350,
  imageReference: '',
  allergens: null,
  vatBasisPoints: 1000,
};

const identityView = (vatRegime: string): VendorLegalIdentityView => ({
  siret: '73282932000074',
  siren: '732829320',
  vatNumber: null,
  legalName: 'Acme SARL',
  street: '1 rue du Pain',
  codePostal: '69004',
  town: 'Lyon',
  contactEmail: 'contact@acme.fr',
  phone: '04 78 00 00 00',
  vatRegime,
  mediatorName: null,
  mediatorUrl: null,
  legalForm: null,
  shareCapital: null,
  registryCity: null,
  legalRepresentative: null,
});

const MID_MARKET = `${TODAY}T09:00:00.000Z`;

describe('Find Live Market Day', () => {
  let store: InMemoryEventStore;
  let schedules: InMemoryMarketScheduleViews;
  let catalogues: InMemoryCatalogueViews;
  let prices: InMemoryMarketPricesViews;
  let legalIdentities: InMemoryVendorLegalIdentityViews;

  beforeEach(async () => {
    store = new InMemoryEventStore();
    schedules = new InMemoryMarketScheduleViews();
    catalogues = new InMemoryCatalogueViews();
    prices = new InMemoryMarketPricesViews();
    legalIdentities = new InMemoryVendorLegalIdentityViews();
    await schedules.recordSchedule(fridaysAtBelleville, 'vendor-1');
    await catalogues.addItemToCatalogue(bourguignon, 'vendor-1');
    await catalogues.addItemToCatalogue(pizza, 'vendor-1');
  });

  const given = (...history: DomainEvent[]): void =>
    store.seedWith(`market-day/vendor-1/market-1/${TODAY}`, history, { vendorId: 'vendor-1' });

  const findLiveDay = (now = MID_MARKET) =>
    new FindLiveMarketDayHandler(new VendorScopedEvents(store), schedules, catalogues, prices, clockAt(now.slice(0, 10), now), legalIdentities)
      .execute(new FindLiveMarketDay('vendor-1', 'market-1', TODAY));

  it('names and prices its dishes as the storefront does, each marked sold out or not', async () => {
    await prices.setPrices({ marketId: 'market-1', prices: { 'item-1': 600 } }, 'vendor-1');
    given(menuSet(TODAY, 'item-1', 'item-2'), soldOut(TODAY, 'item-1'), variantSoldOut(TODAY, 'item-2', 'pepperoni-id'));

    expect((await findLiveDay())?.dishes).toEqual([
      { itemId: 'item-1', name: 'Bourguignon', price: 600, soldOut: true },
      {
        itemId: 'item-2',
        name: 'Pizza',
        variants: [
          { id: 'margherita-id', name: 'Margherita', price: 900, soldOut: false },
          { id: 'pepperoni-id', name: 'Pepperoni', price: 1200, soldOut: true },
        ],
        soldOut: false,
      },
    ]);
  });

  it('gives each variant its ID', async () => {
    given(menuSet(TODAY, 'item-2'));

    expect((await findLiveDay())?.dishes).toMatchObject([
      { itemId: 'item-2', variants: [{ id: 'margherita-id', name: 'Margherita' }, { id: 'pepperoni-id', name: 'Pepperoni' }] },
    ]);
  });

  it('reads a dish sold out once every variant is', async () => {
    given(menuSet(TODAY, 'item-2'), variantSoldOut(TODAY, 'item-2', 'margherita-id'), variantSoldOut(TODAY, 'item-2', 'pepperoni-id'));

    expect((await findLiveDay())?.dishes).toEqual([
      expect.objectContaining({ itemId: 'item-2', soldOut: true }),
    ]);
  });

  it('reads a whole-dish mark standing on a dish with variants as every variant sold out', async () => {
    given(menuSet(TODAY, 'item-2'), soldOut(TODAY, 'item-2'));

    expect((await findLiveDay())?.dishes).toEqual([
      expect.objectContaining({
        variants: [
          { id: 'margherita-id', name: 'Margherita', price: 900, soldOut: true },
          { id: 'pepperoni-id', name: 'Pepperoni', price: 1200, soldOut: true },
        ],
      }),
    ]);
  });

  it('gives a dish sold at its own VAT rate that rate', async () => {
    await catalogues.addItemToCatalogue(chai, 'vendor-1');
    given(menuSet(TODAY, 'item-3'));

    expect((await findLiveDay())?.dishes).toEqual([
      { itemId: 'item-3', name: 'Chaï', price: 350, vatBasisPoints: 1000, soldOut: false },
    ]);
  });

  it('gives a dish with no rate of its own the usual VAT rate', async () => {
    await catalogues.setVatRates(550, {}, 'vendor-1');
    given(menuSet(TODAY, 'item-1'));

    expect((await findLiveDay())?.dishes).toEqual([
      { itemId: 'item-1', name: 'Bourguignon', price: 500, vatBasisPoints: 550, soldOut: false },
    ]);
  });

  it('gives no VAT rate, usual or a dish’s own, to a vendor under the franchise en base who saved rates before declaring it', async () => {
    await catalogues.addItemToCatalogue(chai, 'vendor-1');
    await catalogues.setVatRates(550, {}, 'vendor-1');
    await legalIdentities.provide('vendor-1', identityView('franchise'));
    given(menuSet(TODAY, 'item-1', 'item-3'));

    expect((await findLiveDay())?.dishes).toEqual([
      { itemId: 'item-1', name: 'Bourguignon', price: 500, soldOut: false },
      { itemId: 'item-3', name: 'Chaï', price: 350, soldOut: false },
    ]);
  });

  it('takes no orders for a vendor who charges VAT and has saved no rates', async () => {
    await legalIdentities.provide('vendor-1', identityView('assujetti'));
    given(menuSet(TODAY, 'item-1'));

    expect(await findLiveDay()).toMatchObject({ takesOrders: false });
  });

  it('takes no orders for a vendor who has provided no mentions légales, so no VAT regime', async () => {
    given(menuSet(TODAY, 'item-1'));

    expect(await findLiveDay()).toMatchObject({ takesOrders: false });
  });

  it.each<[string, () => Promise<void>]>([
    ['a vendor under the franchise en base', () => legalIdentities.provide('vendor-1', identityView('franchise'))],
    ['a vendor who charges VAT once their rates are saved', async () => {
      await legalIdentities.provide('vendor-1', identityView('assujetti'));
      await catalogues.setVatRates(550, {}, 'vendor-1');
    }],
  ])('takes orders for %s', async (_vendor, arrange) => {
    await arrange();
    given(menuSet(TODAY, 'item-1'));

    expect(await findLiveDay()).toMatchObject({ takesOrders: true });
  });

  it('leaves out a dish on its menu that the catalogue doesn’t hold yet, so no price is guessed', async () => {
    given(menuSet(TODAY, 'item-1', 'item-3'));

    expect((await findLiveDay())?.dishes.map(dish => dish.itemId)).toEqual(['item-1']);
  });

  it('no longer reports a dish sold out once the vendor marks it available again', async () => {
    given(menuSet(TODAY, 'item-1', 'item-2'), soldOut(TODAY, 'item-2'), available(TODAY, 'item-2'));

    expect((await findLiveDay())?.dishes).toMatchObject([
      { itemId: 'item-1', soldOut: false },
      { itemId: 'item-2', soldOut: false },
    ]);
  });

  it('reads a dish sold out, taken off the menu and put back, as available', async () => {
    given(menuSet(TODAY, 'item-1'), soldOut(TODAY, 'item-1'), menuSet(TODAY, 'item-3'), menuSet(TODAY, 'item-1'));

    expect((await findLiveDay())?.dishes).toMatchObject([{ itemId: 'item-1', soldOut: false }]);
  });

  it('reads a variant sold out, its dish taken off the menu and put back, as available', async () => {
    given(menuSet(TODAY, 'item-2'), variantSoldOut(TODAY, 'item-2', 'pepperoni-id'), menuSet(TODAY, 'item-1'), menuSet(TODAY, 'item-2'));

    expect((await findLiveDay())?.dishes).toMatchObject([
      { itemId: 'item-2', variants: [{ name: 'Margherita', soldOut: false }, { name: 'Pepperoni', soldOut: false }] },
    ]);
  });

  it('keeps a dish and a variant sold out while a new menu still carries them', async () => {
    given(
      menuSet(TODAY, 'item-1', 'item-2'),
      soldOut(TODAY, 'item-1'),
      variantSoldOut(TODAY, 'item-2', 'pepperoni-id'),
      menuSet(TODAY, 'item-1', 'item-2', 'item-3'),
    );

    expect((await findLiveDay())?.dishes).toMatchObject([
      { itemId: 'item-1', soldOut: true },
      { itemId: 'item-2', variants: [{ name: 'Margherita', soldOut: false }, { name: 'Pepperoni', soldOut: true }] },
    ]);
  });

  it('reports the day closed once the vendor closes it by hand', async () => {
    given(menuSet(TODAY, 'item-1'), closed(TODAY));

    expect(await findLiveDay()).toMatchObject({ closed: true });
  });

  it('no longer reports the day closed once the vendor reopens it', async () => {
    given(menuSet(TODAY, 'item-1'), closed(TODAY), reopened(TODAY, '11:30'));

    expect(await findLiveDay()).toMatchObject({ closed: false });
  });

  it('reports online orders paused until the time the pause ends', async () => {
    given(menuSet(TODAY, 'item-1'), paused(TODAY, '11:20', '10:50'));

    expect(await findLiveDay()).toMatchObject({ pause: { until: '11:20' } });
  });

  it('reports online orders paused with no end until the vendor resumes them', async () => {
    given(menuSet(TODAY, 'item-1'), paused(TODAY, undefined, '10:50'));

    expect((await findLiveDay())?.pause).toEqual({});
  });

  it('reports no pause once the time it ends has passed', async () => {
    given(menuSet(TODAY, 'item-1'), paused(TODAY, '10:55', '10:40'));

    expect((await findLiveDay())?.pause).toBeUndefined();
  });

  it('reports no pause once the vendor resumes online orders', async () => {
    given(menuSet(TODAY, 'item-1'), paused(TODAY, undefined, '10:40'), resumed(TODAY, '10:50'));

    expect((await findLiveDay())?.pause).toBeUndefined();
  });

  it('gives the instant its market ends', async () => {
    expect(await findLiveDay()).toMatchObject({ endsAt: `${TODAY}T12:00:00.000Z` });
  });

  it.each([
    ['due', 'at 07:00 in Paris, before its market opens', `${TODAY}T05:00:00.000Z`],
    ['trading', 'at 11:00 in Paris, while its market is open', `${TODAY}T09:00:00.000Z`],
    ['over', 'at 15:00 in Paris, once its market has closed', `${TODAY}T13:00:00.000Z`],
    ['past', 'the morning after', '2026-06-20T09:00:00.000Z'],
    ['future', 'the morning before', '2026-06-18T09:00:00.000Z'],
  ])('reports the day as %s %s', async (phase, _, now) => {
    expect(await findLiveDay(now)).toMatchObject({ phase });
  });

  it('reports no live day once no schedule covers the date, even with a menu on record', async () => {
    given(menuSet(TODAY, 'item-1'));
    await schedules.cancelSchedule('schedule-1', 'vendor-1');

    await expect(findLiveDay()).resolves.toBeUndefined();
  });
});
