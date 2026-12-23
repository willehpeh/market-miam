import {
  CatalogueViewItem,
  FindCustomerStorefront,
  FindCustomerStorefrontHandler,
  FindUpcomingMarketDaysHandler,
  InMemoryCatalogueViews,
  InMemoryMarketDayViews,
  InMemoryMarketPricesViews,
  InMemoryMarketScheduleViews,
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
  let storefronts: InMemoryVendorStorefrontViews;
  let catalogues: InMemoryCatalogueViews;
  let schedules: InMemoryMarketScheduleViews;
  let menus: InMemoryMarketDayViews;

  beforeEach(async () => {
    storefronts = new InMemoryVendorStorefrontViews();
    catalogues = new InMemoryCatalogueViews();
    schedules = new InMemoryMarketScheduleViews();
    menus = new InMemoryMarketDayViews();
    await storefronts.open('vendor-id');
    await storefronts.publish('vendor-id');
  });

  const findStorefront = (now = '2024-02-05T00:00:00.000Z') => {
    const upcoming = new FindUpcomingMarketDaysHandler(schedules, menus, catalogues, new InMemoryMarketPricesViews(), clockAt('2024-02-05', now));
    return new FindCustomerStorefrontHandler(storefronts, catalogues, upcoming)
      .execute(new FindCustomerStorefront('vendor-id'));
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

  describe('a market planned for Monday 5 February, 8h to 14h', () => {
    beforeEach(async () => {
      await schedules.recordSchedule({
        scheduleId: 'schedule-1',
        marketId: 'market-1',
        market: { name: 'Marché de Belleville', codePostal: '75011', town: 'Paris' },
        startDate: '2024-02-05',
        days: [{ day: 'MON', startTime: '08:00', endTime: '14:00' }],
        frequency: 'once',
      }, 'vendor-id');
    });

    it.each([
      ['opens today, at 7h that morning', '2024-02-05T06:00:00.000Z', true],
      ['no longer opens today once it trades, at 11h', '2024-02-05T10:00:00.000Z', false],
    ])('%s', async (_, now, opensToday) => {
      expect(await findStorefront(now)).toMatchObject({ upcomingMarkets: [{ marketId: 'market-1', opensToday }] });
    });
  });

  it('does not say a market on a later day opens today', async () => {
    await schedules.recordSchedule({
      scheduleId: 'schedule-1',
      marketId: 'market-1',
      market: { name: 'Marché de Belleville', codePostal: '75011', town: 'Paris' },
      startDate: '2024-02-05',
      days: [{ day: 'SAT', startTime: '08:00', endTime: '14:00' }],
      frequency: 'once',
    }, 'vendor-id');

    expect(await findStorefront()).toMatchObject({ upcomingMarkets: [{ marketId: 'market-1', opensToday: false }] });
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

    it('leaves out of the day’s menu a format the day leaves off, the carte keeping it', async () => {
      await menus.setMenu({ marketId: 'market-1', date: '2024-02-05', itemIds: ['pizza'], leftOffVariantIds: { pizza: ['pepperoni-id'] } }, 'vendor-id');

      expect(await findStorefront('2024-02-05T10:00:00.000Z')).toMatchObject({
        items: [{ itemId: 'pizza', variants: [{ id: 'margherita-id' }, { id: 'pepperoni-id' }] }],
        upcomingMarkets: [{ items: [{ itemId: 'pizza', variants: [{ id: 'margherita-id' }] }] }],
      });
    });

    it('lists a dish among the sold-out dishes once every format the day offers is sold out', async () => {
      await menus.setMenu({ marketId: 'market-1', date: '2024-02-05', itemIds: ['pizza'], leftOffVariantIds: { pizza: ['pepperoni-id'] } }, 'vendor-id');
      await menus.markVariantSoldOut({ marketId: 'market-1', date: '2024-02-05', itemId: 'pizza', variantId: 'margherita-id' }, 'vendor-id');

      expect(await findStorefront('2024-02-05T10:00:00.000Z')).toMatchObject({
        upcomingMarkets: [{ marketId: 'market-1', soldOutItemIds: ['pizza'] }],
      });
    });

    it('offers on a day already prepared a format added to the dish since', async () => {
      await menus.setMenu({ marketId: 'market-1', date: '2024-02-05', itemIds: ['pizza'], leftOffVariantIds: { pizza: ['pepperoni-id'] } }, 'vendor-id');
      await catalogues.reviseItem('pizza', { ...pizza, variants: [...(pizza.variants ?? []), { id: 'regina-id', name: 'Regina', description: '', price: 1300 }] }, 'vendor-id');

      expect(await findStorefront('2024-02-05T10:00:00.000Z')).toMatchObject({
        upcomingMarkets: [{ items: [{ itemId: 'pizza', variants: [{ id: 'margherita-id' }, { id: 'regina-id' }] }] }],
      });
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

  });
});
