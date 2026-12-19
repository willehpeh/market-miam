import {
  CatalogueViewItem,
  FindCustomerStorefront,
  FindCustomerStorefrontHandler,
  FindUpcomingMarketDaysHandler,
  InMemoryCatalogueViews,
  InMemoryMarketDayViews,
  InMemoryMarketPricesViews,
  InMemoryMarketScheduleViews,
  InMemorySubdomainRegistry,
  InMemoryVendorLegalIdentityViews,
  InMemoryVendorStorefrontViews,
} from '@market-miam/market-days';
import { clockAt } from '../../clock-at';

const pizza: CatalogueViewItem = {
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

describe('FindCustomerStorefront', () => {
  let registry: InMemorySubdomainRegistry;
  let storefronts: InMemoryVendorStorefrontViews;
  let catalogues: InMemoryCatalogueViews;
  let schedules: InMemoryMarketScheduleViews;
  let menus: InMemoryMarketDayViews;

  beforeEach(async () => {
    registry = new InMemorySubdomainRegistry();
    storefronts = new InMemoryVendorStorefrontViews();
    catalogues = new InMemoryCatalogueViews();
    schedules = new InMemoryMarketScheduleViews();
    menus = new InMemoryMarketDayViews();
    await registry.register('acme-bakery', 'vendor-id');
    await storefronts.open('vendor-id');
    await storefronts.publish('vendor-id');
  });

  const findStorefront = (now = '2024-02-05T00:00:00.000Z') => {
    const upcoming = new FindUpcomingMarketDaysHandler(schedules, menus, catalogues, new InMemoryMarketPricesViews(), clockAt('2024-02-05', now));
    return new FindCustomerStorefrontHandler(registry, storefronts, catalogues, upcoming, new InMemoryVendorLegalIdentityViews())
      .execute(new FindCustomerStorefront('acme-bakery'));
  };

  it('gives each variant its ID, on the carte and on a market day’s menu', async () => {
    await catalogues.addItemToCatalogue(pizza, 'vendor-id');
    await schedules.recordSchedule({
      scheduleId: 'schedule-1',
      marketId: 'market-1',
      market: { name: 'Marché de Belleville', streetAddress: 'Boulevard de Belleville', codePostal: '75011', town: 'Paris', pitch: 'B12' },
      startDate: '2024-02-05',
      days: [{ day: 'SAT', startTime: '08:00', endTime: '14:00' }],
      frequency: 'once',
    }, 'vendor-id');
    await menus.setMenu({ marketId: 'market-1', date: '2024-02-10', itemIds: ['pizza'] }, 'vendor-id');
    const variants = [{ id: 'margherita-id', name: 'Margherita' }, { id: 'pepperoni-id', name: 'Pepperoni' }];

    expect(await findStorefront()).toMatchObject({
      items: [{ itemId: 'pizza', variants }],
      upcomingMarkets: [{ date: '2024-02-10', items: [{ itemId: 'pizza', variants }] }],
    });
  });

  describe('while the market trades', () => {
    beforeEach(async () => {
      await catalogues.addItemToCatalogue(pizza, 'vendor-id');
      await schedules.recordSchedule({
        scheduleId: 'schedule-1',
        marketId: 'market-1',
        market: { name: 'Marché de Belleville', codePostal: '75011', town: 'Paris' },
        startDate: '2024-02-05',
        days: [{ day: 'MON', startTime: '08:00', endTime: '14:00' }],
        frequency: 'once',
      }, 'vendor-id');
      await menus.setMenu({ marketId: 'market-1', date: '2024-02-05', itemIds: ['pizza'] }, 'vendor-id');
    });

    it('answers the live market’s online orders paused until a time', async () => {
      await menus.pause({ marketId: 'market-1', date: '2024-02-05', until: '11:30' }, 'vendor-id');

      expect(await findStorefront('2024-02-05T10:00:00.000Z')).toMatchObject({
        upcomingMarkets: [{ marketId: 'market-1', inProgress: true, pause: { until: '11:30' } }],
      });
    });

    it('answers the live market’s online orders paused until resumed, with no time', async () => {
      await menus.pause({ marketId: 'market-1', date: '2024-02-05' }, 'vendor-id');

      const [market] = (await findStorefront('2024-02-05T10:00:00.000Z') as { upcomingMarkets: { pause?: object }[] }).upcomingMarkets;
      expect(market.pause).toEqual({});
    });

    it('lists a dish with every variant sold out among the sold-out dishes', async () => {
      await menus.markVariantSoldOut({ marketId: 'market-1', date: '2024-02-05', itemId: 'pizza', variantId: 'margherita-id' }, 'vendor-id');
      await menus.markVariantSoldOut({ marketId: 'market-1', date: '2024-02-05', itemId: 'pizza', variantId: 'pepperoni-id' }, 'vendor-id');

      expect(await findStorefront('2024-02-05T10:00:00.000Z')).toMatchObject({
        upcomingMarkets: [{ marketId: 'market-1', soldOutItemIds: ['pizza'] }],
      });
    });

    it('leaves a dish with one variant sold out on sale, the variant listed', async () => {
      await menus.markVariantSoldOut({ marketId: 'market-1', date: '2024-02-05', itemId: 'pizza', variantId: 'margherita-id' }, 'vendor-id');

      expect(await findStorefront('2024-02-05T10:00:00.000Z')).toMatchObject({
        upcomingMarkets: [{ marketId: 'market-1', soldOutItemIds: [], soldOutVariantIds: { pizza: ['margherita-id'] } }],
      });
    });

    it('answers no pause once a timed pause’s time has passed, the vendor not having resumed', async () => {
      await menus.pause({ marketId: 'market-1', date: '2024-02-05', until: '11:30' }, 'vendor-id');

      const [market] = (await findStorefront('2024-02-05T10:31:00.000Z') as { upcomingMarkets: { pause?: object }[] }).upcomingMarkets;
      expect(market.pause).toBeUndefined();
    });
  });
});
