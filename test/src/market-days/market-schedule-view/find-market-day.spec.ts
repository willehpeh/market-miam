import {
  FindMarketDay,
  FindMarketDayHandler,
  InMemoryCatalogueViews,
  InMemoryMarketDayViews,
  InMemoryMarketPricesViews,
  InMemoryMarketScheduleViews,
  MarketScheduleView
} from '@market-miam/market-days';
import { clockAt } from '../../clock-at';

const market = {
  name: 'Marché de Belleville',
  streetAddress: 'Boulevard de Belleville',
  codePostal: '75011',
  town: 'Paris',
  pitch: 'B12',
};

// Saturdays, weekly, from well before any date these specs ask about.
function scheduleWith(overrides: Partial<MarketScheduleView> = {}): MarketScheduleView {
  return {
    scheduleId: 'schedule-1',
    marketId: 'market-1',
    market,
    startDate: '2024-01-06',
    days: [{ day: 'SAT', startTime: '08:00', endTime: '14:00' }],
    frequency: { weeks: 1 },
    ...overrides,
  };
}

describe('FindMarketDay', () => {
  let views: InMemoryMarketScheduleViews;
  let menus: InMemoryMarketDayViews;
  let catalogues: InMemoryCatalogueViews;

  beforeEach(() => {
    views = new InMemoryMarketScheduleViews();
    menus = new InMemoryMarketDayViews();
    catalogues = new InMemoryCatalogueViews();
  });

  function findDay(date: string, today = '2024-02-10', now = '2024-02-10T09:00:00.000Z') {
    return new FindMarketDayHandler(views, menus, catalogues, new InMemoryMarketPricesViews(), clockAt(today, now))
      .execute(new FindMarketDay('vendor-id', 'market-1', date));
  }

  it('describes the day the vendor is standing at', async () => {
    await views.recordSchedule(scheduleWith(), 'vendor-id');

    expect(await findDay('2024-02-10')).toEqual({
      scheduleId: 'schedule-1',
      marketId: 'market-1',
      date: '2024-02-10',
      day: 'SAT',
      startTime: '08:00',
      endTime: '14:00',
      absent: false,
      phase: 'trading',
      // 10h Paris against a market that closes at 14h. Four hours, plus the closing
      // minute itself: `over` starts at 14h01, which is what the countdown names.
      nextPhaseInMs: 14_460_000,
      items: [],
      outcomes: {},
      closed: false,
      calledOff: false,
      soldOutItemIds: [],
      soldOutVariantIds: {},
      market,
    });
  });

  // Decision 59: the screen sets one timer off this rather than polling, so the wait for
  // a market to open is a duration the server states, never one the device works out.
  it('counts down to opening on a day that has not started', async () => {
    await views.recordSchedule(scheduleWith(), 'vendor-id');

    expect(await findDay('2024-02-10', '2024-02-10', '2024-02-10T06:00:00.000Z')).toMatchObject({
      phase: 'due',
      nextPhaseInMs: 3_660_000,
    });
  });

  // The screen the vendor ran the market on stays open past closing time, so `over` needs
  // its own countdown — to midnight, where the day stops being today at all.
  it('counts down to midnight on a day whose market has ended', async () => {
    await views.recordSchedule(scheduleWith(), 'vendor-id');

    expect(await findDay('2024-02-10', '2024-02-10', '2024-02-10T14:00:00.000Z')).toMatchObject({
      phase: 'over',
      nextPhaseInMs: 32_400_000,
    });
  });

  // Decision 61: nothing follows `past`, and a day still days away has a boundary no timer
  // would wait for. Both carry no countdown at all — a zero is what a timer spins on.
  it.each([
    ['a day already behind the vendor', '2024-01-13'],
    ['a day still to come', '2024-02-17'],
  ])('leaves %s without a countdown', async (_, date) => {
    await views.recordSchedule(scheduleWith(), 'vendor-id');

    expect(await findDay(date)).not.toHaveProperty('nextPhaseInMs');
  });

  // Why this query exists: the upcoming window looks forward only, and a vendor keeps the
  // right to look at a day they closed — long after it has left every list.
  it('describes a day the vendor closed months ago', async () => {
    await views.recordSchedule(scheduleWith(), 'vendor-id');
    await catalogues.addItemToCatalogue(
      { itemId: 'item-1', name: 'Bourguignon', description: '', price: 500, imageReference: '', allergens: null },
      'vendor-id',
    );
    await menus.setMenu({ marketId: 'market-1', date: '2024-01-13', itemIds: ['item-1'] }, 'vendor-id');
    await menus.markSoldOut({ marketId: 'market-1', date: '2024-01-13', itemId: 'item-1' }, 'vendor-id');
    await menus.close({ marketId: 'market-1', date: '2024-01-13', time: '11:00' }, 'vendor-id');

    expect(await findDay('2024-01-13')).toMatchObject({
      date: '2024-01-13',
      closed: true,
      // Shut at 11h, three hours into the market: packed up early, not called off.
      calledOff: false,
      phase: 'past',
      items: [expect.objectContaining({ itemId: 'item-1' })],
      soldOutItemIds: ['item-1'],
    });
  });

  it("carries the day's sold-out variants", async () => {
    await views.recordSchedule(scheduleWith(), 'vendor-id');
    await menus.setMenu({ marketId: 'market-1', date: '2024-01-13', itemIds: ['pizza'] }, 'vendor-id');
    await menus.markVariantSoldOut({ marketId: 'market-1', date: '2024-01-13', itemId: 'pizza', variantId: 'grande-id' }, 'vendor-id');

    expect(await findDay('2024-01-13')).toMatchObject({ soldOutVariantIds: { pizza: ['grande-id'] } });
  });

  // Decision 75: the screens ask the server where a day stands, so the difference between a
  // stand packed up early and one called off before it opened is said here rather than
  // re-derived from `closed` and the hours on a phone.
  it('says when a day was called off rather than traded', async () => {
    await views.recordSchedule(scheduleWith(), 'vendor-id');
    await menus.close({ marketId: 'market-1', date: '2024-01-13', time: '07:00' }, 'vendor-id');

    expect(await findDay('2024-01-13')).toMatchObject({ closed: true, calledOff: true });
  });

  // Slice 2b: the live screen reads the bilan back off the point lookup — the same row the
  // availability came from, so one read answers both halves of the closed screen.
  it('carries the bilan the vendor recorded', async () => {
    await views.recordSchedule(scheduleWith(), 'vendor-id');
    await catalogues.addItemToCatalogue(
      { itemId: 'item-1', name: 'Bourguignon', description: '', price: 500, imageReference: '', allergens: null },
      'vendor-id',
    );
    await menus.setMenu({ marketId: 'market-1', date: '2024-02-10', itemIds: ['item-1'] }, 'vendor-id');
    await menus.recordBilan(
      { marketId: 'market-1', date: '2024-02-10', outcomes: { 'item-1': 'did_well' } },
      'vendor-id',
    );

    expect(await findDay('2024-02-10')).toMatchObject({ outcomes: { 'item-1': 'did_well' } });
  });

  // A vendor can hold more than one schedule at the same market — a Saturday morning and a
  // Tuesday evening pitch. The day asked for decides which one describes it.
  it('says online orders are paused, until when', async () => {
    await views.recordSchedule(scheduleWith(), 'vendor-id');
    await menus.setMenu({ marketId: 'market-1', date: '2024-02-10', itemIds: [] }, 'vendor-id');
    await menus.pause({ marketId: 'market-1', date: '2024-02-10', until: '10:20' }, 'vendor-id');

    expect(await findDay('2024-02-10')).toMatchObject({ pause: { until: '10:20' } });
  });

  it('says nothing of a pause once the time it ends has passed', async () => {
    await views.recordSchedule(scheduleWith(), 'vendor-id');
    await menus.setMenu({ marketId: 'market-1', date: '2024-02-10', itemIds: [] }, 'vendor-id');
    await menus.pause({ marketId: 'market-1', date: '2024-02-10', until: '09:50' }, 'vendor-id');

    expect((await findDay('2024-02-10'))?.pause).toBeUndefined();
  });

  it('describes the day from whichever of the market\'s schedules covers it', async () => {
    await views.recordSchedule(scheduleWith(), 'vendor-id');
    await views.recordSchedule(scheduleWith({
      scheduleId: 'schedule-2',
      days: [{ day: 'TUE', startTime: '17:00', endTime: '20:00' }],
    }), 'vendor-id');

    expect(await findDay('2024-02-13')).toMatchObject({
      scheduleId: 'schedule-2',
      date: '2024-02-13',
      day: 'TUE',
      startTime: '17:00',
      endTime: '20:00',
    });
  });

  it('suppresses the menu on a day the vendor declared absent from', async () => {
    await views.recordSchedule(
      scheduleWith({ absences: [{ from: '2024-02-10', to: '2024-02-10' }] }),
      'vendor-id',
    );
    await catalogues.addItemToCatalogue(
      { itemId: 'item-1', name: 'Bourguignon', description: '', price: 500, imageReference: '', allergens: null },
      'vendor-id',
    );
    await menus.setMenu({ marketId: 'market-1', date: '2024-02-10', itemIds: ['item-1'] }, 'vendor-id');

    expect(await findDay('2024-02-10')).toMatchObject({
      absent: true,
      items: [],
      soldOutItemIds: [],
    });
  });

  it('finds nothing on a date the market does not recur on', async () => {
    await views.recordSchedule(scheduleWith(), 'vendor-id');

    expect(await findDay('2024-02-11')).toBeUndefined();
  });

  it('finds nothing at a market the vendor has no schedule for', async () => {
    await views.recordSchedule(scheduleWith({ marketId: 'market-2' }), 'vendor-id');

    expect(await findDay('2024-02-10')).toBeUndefined();
  });

  // Two markets on one date is a supported shape (decision 2 — closing the morning market
  // promotes the evening one), and the day's own row is keyed by market as well as date.
  // Reading the date alone would answer for whichever market's row came back first.
  it('reads the menu of the market asked about, not another market on the same date', async () => {
    await views.recordSchedule(scheduleWith(), 'vendor-id');
    await views.recordSchedule(scheduleWith({ scheduleId: 'schedule-2', marketId: 'market-2' }), 'vendor-id');
    await catalogues.addItemToCatalogue(
      { itemId: 'item-1', name: 'Bourguignon', description: '', price: 500, imageReference: '', allergens: null },
      'vendor-id',
    );
    await menus.setMenu({ marketId: 'market-2', date: '2024-02-10', itemIds: ['item-1'] }, 'vendor-id');
    await menus.markSoldOut({ marketId: 'market-2', date: '2024-02-10', itemId: 'item-1' }, 'vendor-id');
    await menus.close({ marketId: 'market-2', date: '2024-02-10', time: '11:00' }, 'vendor-id');

    expect(await findDay('2024-02-10')).toMatchObject({
      marketId: 'market-1',
      items: [],
      soldOutItemIds: [],
      closed: false,
    });
  });
});
