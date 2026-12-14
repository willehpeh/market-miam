import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { DishSoldByVariantError, ItemNotPlannedError, NoSuchItemError, MarketDayClosedError, MarketDayNotTodayError } from '@market-miam/market-days';
import { marketDayHarness } from '../market-day-harness';
import { itemAdded, itemRetired } from '../catalogue-events';
import { closed, menuSet, soldOut } from '../market-day-events';
import { LAST_SATURDAY, SATURDAY, TODAY } from '../set-market-day-menu/test-data';

const pizza = itemAdded('pizza', { price: undefined, variants: [
  { id: 'petite-id', name: 'Petite', description: '', price: 900 },
  { id: 'grande-id', name: 'Grande', description: '', price: 1200 },
] });

describe('Mark Item As Available', () => {
  let store: InMemoryEventStore;
  let given: (date: string, ...history: DomainEvent[]) => void;
  let givenCatalogue: (...history: DomainEvent[]) => void;
  let markAvailable: (date: string, itemId?: string) => Promise<void>;

  beforeEach(() => {
    ({ store, given, givenCatalogue, markAvailable } = marketDayHarness());
  });

  it('marks a sold-out item as available again', async () => {
    given(TODAY, menuSet(TODAY, 'item-1'), soldOut(TODAY, 'item-1'));

    await markAvailable(TODAY);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'ItemMarkedAsAvailable',
        payload: { itemId: 'item-1', marketId: 'market-1', date: TODAY, time: '11:00' },
      }),
    ]);
  });

  it('takes marking a never-sold-out item available as a no-op, appending nothing', async () => {
    given(TODAY, menuSet(TODAY, 'item-1'));

    await markAvailable(TODAY);

    expect(store.newEvents()).toEqual([]);
  });

  it("rejects an item that is not on today's menu", async () => {
    await expect(() => markAvailable(TODAY)).rejects.toThrow(ItemNotPlannedError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects a day that is not today', async () => {
    given(SATURDAY, menuSet(SATURDAY, 'item-1'));

    await expect(() => markAvailable(SATURDAY)).rejects.toThrow(MarketDayNotTodayError);
    await expect(() => markAvailable(LAST_SATURDAY)).rejects.toThrow(MarketDayNotTodayError);
    expect(store.newEvents()).toEqual([]);
  });

  // The undo stops with the phase it belongs to: after close, a dish that came back
  // is a reopen away, not an availability mark (decision 29).
  it('rejects making an item available once the day is closed', async () => {
    given(TODAY, menuSet(TODAY, 'item-1'), soldOut(TODAY, 'item-1'), closed(TODAY));

    await expect(() => markAvailable(TODAY)).rejects.toThrow(MarketDayClosedError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects a dish with variants, sold out variant by variant', async () => {
    givenCatalogue(pizza);
    given(TODAY, menuSet(TODAY, 'pizza'));

    await expect(() => markAvailable(TODAY, 'pizza')).rejects.toThrow(DishSoldByVariantError);
    expect(store.newEvents()).toEqual([]);
  });

  it('lifts a whole-dish mark standing on a dish with variants', async () => {
    givenCatalogue(pizza);
    given(TODAY, menuSet(TODAY, 'pizza'), soldOut(TODAY, 'pizza'));

    await markAvailable(TODAY, 'pizza');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'ItemMarkedAsAvailable', payload: expect.objectContaining({ itemId: 'pizza' }) }),
    ]);
  });

  it('rejects a dish retired while on the menu', async () => {
    given(TODAY, menuSet(TODAY, 'item-1'), soldOut(TODAY, 'item-1'));
    givenCatalogue(itemRetired('item-1'));

    await expect(() => markAvailable(TODAY)).rejects.toThrow(NoSuchItemError);
    expect(store.newEvents()).toEqual([]);
  });
});
