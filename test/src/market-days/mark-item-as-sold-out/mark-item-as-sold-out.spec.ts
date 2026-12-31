import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { DishSoldByVariantError, ItemNotPlannedError, NoSuchItemError, MarketDayClosedError, MarketDayNotTodayError } from '@market-miam/market-days';
import { marketDayHarness } from '../market-day-harness';
import { dishWithVariantsAdded, itemRetired } from '../catalogue-events';
import { available, closed, menuSet, reopened, soldOut } from '../market-day-events';
import { LAST_SATURDAY, SATURDAY, TODAY } from '../set-market-day-menu/test-data';

describe('Mark Item As Sold Out', () => {
  let store: InMemoryEventStore;
  let given: (date: string, ...history: DomainEvent[]) => void;
  let givenCatalogue: (...history: DomainEvent[]) => void;
  let markSoldOut: (date: string, itemId?: string) => Promise<void>;

  beforeEach(() => {
    ({ store, given, givenCatalogue, markSoldOut } = marketDayHarness());
  });

  it("marks an item on today's menu as sold out", async () => {
    given(TODAY, menuSet(TODAY, 'item-1'));

    await markSoldOut(TODAY);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'ItemMarkedAsSoldOut',
        payload: { itemId: 'item-1', marketId: 'market-1', date: TODAY, time: '11:00', soldOutAt: `${TODAY}T09:00:00.000Z` },
      }),
    ]);
  });

  it('stamps a sold-out with the minute it happened, on the Paris clock', async () => {
    ({ store, given, markSoldOut } = marketDayHarness(`${TODAY}T09:42:00.000Z`));
    given(TODAY, menuSet(TODAY, 'item-1'));

    await markSoldOut(TODAY);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'ItemMarkedAsSoldOut', payload: expect.objectContaining({ time: '11:42' }) }),
    ]);
  });

  it('records the instant a sold-out happened, for Ordering to set it against an order’s placing', async () => {
    ({ store, given, markSoldOut } = marketDayHarness(`${TODAY}T09:42:17.250Z`));
    given(TODAY, menuSet(TODAY, 'item-1'));

    await markSoldOut(TODAY);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'ItemMarkedAsSoldOut', payload: expect.objectContaining({ soldOutAt: `${TODAY}T09:42:17.250Z` }) }),
    ]);
  });

  // A re-statement, not a violation: a retried tap or a second device saying what is
  // already true appends nothing — a duplicate event would corrupt the availability
  // timeline. Same stance as setMenu unchanged and retiring twice.
  it('takes a second sold-out mark as a no-op, appending nothing', async () => {
    given(TODAY, menuSet(TODAY, 'item-1'), soldOut(TODAY, 'item-1'));

    await markSoldOut(TODAY);

    expect(store.newEvents()).toEqual([]);
  });

  it("rejects an item that is not on today's menu", async () => {
    await expect(() => markSoldOut(TODAY)).rejects.toThrow(ItemNotPlannedError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects an item that has been taken off the menu', async () => {
    given(TODAY, menuSet(TODAY, 'item-1'), menuSet(TODAY, 'item-2'));

    await expect(() => markSoldOut(TODAY)).rejects.toThrow(ItemNotPlannedError);
  });

  it('marks an item sold out again once it returns to the menu', async () => {
    given(TODAY, menuSet(TODAY, 'item-1'), soldOut(TODAY, 'item-1'), menuSet(TODAY, 'item-2'), menuSet(TODAY, 'item-1'));

    await markSoldOut(TODAY);

    expect(store.newEvents()).toEqual([expect.objectContaining({ type: 'ItemMarkedAsSoldOut' })]);
  });

  it('lets an item sell out again after coming back', async () => {
    given(TODAY, menuSet(TODAY, 'item-1'), soldOut(TODAY, 'item-1'), available(TODAY, 'item-1'));

    await markSoldOut(TODAY);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'ItemMarkedAsSoldOut' }),
    ]);
  });

  // Closing says the stand packed up, not that the bourguignon came back: a second
  // mark stays the no-op it was, so nothing is appended (decision 31).
  it('leaves sold-out items sold out across a close and reopen', async () => {
    given(TODAY, menuSet(TODAY, 'item-1'), soldOut(TODAY, 'item-1'), closed(TODAY), reopened(TODAY));

    await markSoldOut(TODAY);

    expect(store.newEvents()).toEqual([]);
  });

  it("rejects an item that is on another day's menu", async () => {
    given(SATURDAY, menuSet(SATURDAY, 'item-1'));

    await expect(() => markSoldOut(TODAY)).rejects.toThrow(ItemNotPlannedError);
  });

  it('rejects marking a future day sold out, even one with the item on its menu', async () => {
    given(SATURDAY, menuSet(SATURDAY, 'item-1'));

    await expect(() => markSoldOut(SATURDAY)).rejects.toThrow(MarketDayNotTodayError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects marking a past day sold out', async () => {
    await expect(() => markSoldOut(LAST_SATURDAY)).rejects.toThrow(MarketDayNotTodayError);
    expect(store.newEvents()).toEqual([]);
  });

  // Once the stand is shut, *it's gone right now* is no longer a claim the day can
  // carry — what sold out that day becomes an outcome, recorded separately (decision 29).
  it('rejects marking an item sold out once the day is closed', async () => {
    given(TODAY, menuSet(TODAY, 'item-1'), closed(TODAY));

    await expect(() => markSoldOut(TODAY)).rejects.toThrow(MarketDayClosedError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects a dish with variants, sold out variant by variant', async () => {
    givenCatalogue(dishWithVariantsAdded());
    given(TODAY, menuSet(TODAY, 'pizza'));

    await expect(() => markSoldOut(TODAY, 'pizza')).rejects.toThrow(DishSoldByVariantError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects a dish retired while on the menu', async () => {
    given(TODAY, menuSet(TODAY, 'item-1'));
    givenCatalogue(itemRetired('item-1'));

    await expect(() => markSoldOut(TODAY)).rejects.toThrow(NoSuchItemError);
    expect(store.newEvents()).toEqual([]);
  });
});
