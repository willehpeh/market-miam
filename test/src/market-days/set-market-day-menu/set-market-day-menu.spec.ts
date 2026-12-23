import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { EmptyValueError } from '@market-miam/common';
import {
  ItemNotPlannedError,
  MarketDayClosedError,
  MarketDayInThePastError,
  NoSuchItemError,
  SetMarketDayMenu,
  SetMarketDayMenuHandler,
  UnknownVariantError
} from '@market-miam/market-days';
import { LAST_SATURDAY, SATURDAY, TestSetMarketDayMenu, TODAY } from './test-data';
import { marketDayHarness, scheduledOn } from '../market-day-harness';
import { closed, menuSet, menuSetLeavingOff } from '../market-day-events';
import { catalogueStream, dishWithVariantsAdded, itemRetired } from '../catalogue-events';

class DishLeftWithoutVariantsError extends Error {}

const pizzaWithout = (...variantIds: string[]): SetMarketDayMenu =>
  new SetMarketDayMenu({ vendorId: 'vendor-1', itemIds: ['pizza'], leftOffVariantIds: { pizza: variantIds }, marketId: 'market-1', date: SATURDAY });

describe('Set Market Day Menu', () => {
  let store: InMemoryEventStore;
  let handler: SetMarketDayMenuHandler;
  let given: (date: string, ...history: DomainEvent[]) => void;
  let givenCatalogue: (...history: DomainEvent[]) => void;
  let givenCalendar: (...history: DomainEvent[]) => void;
  let setMenu: (date: string, ...itemIds: string[]) => Promise<void>;

  beforeEach(() => {
    ({ store, menus: handler, given, givenCatalogue, givenCalendar, setMenu } = marketDayHarness());
  });

  it('sets the menu for a market day', async () => {
    await handler.execute(TestSetMarketDayMenu.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'MarketDayMenuSet',
        payload: { itemIds: ['item-1', 'item-2'], marketId: 'market-1', date: SATURDAY },
      }),
    ]);
  });

  it('sets a menu leaving a format of a dish off', async () => {
    givenCatalogue(dishWithVariantsAdded());

    await handler.execute(pizzaWithout('grande-id'));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'MarketDayMenuSet',
        payload: { itemIds: ['pizza'], leftOffVariantIds: { pizza: ['grande-id'] }, marketId: 'market-1', date: SATURDAY },
      }),
    ]);
  });

  it('records a change to the formats left off alone', async () => {
    givenCatalogue(dishWithVariantsAdded());
    given(SATURDAY, menuSet(SATURDAY, 'pizza'));

    await handler.execute(pizzaWithout('grande-id'));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ payload: { itemIds: ['pizza'], leftOffVariantIds: { pizza: ['grande-id'] }, marketId: 'market-1', date: SATURDAY } }),
    ]);
  });

  it('raises nothing when the menu leaves the same formats off', async () => {
    givenCatalogue(dishWithVariantsAdded());
    given(SATURDAY, menuSetLeavingOff(SATURDAY, 'pizza', 'grande-id'));

    await handler.execute(pizzaWithout('grande-id'));

    expect(store.newEvents()).toEqual([]);
  });

  it('rejects leaving off a format the dish does not have', async () => {
    givenCatalogue(dishWithVariantsAdded());

    await expect(() => handler.execute(pizzaWithout('moyenne-id'))).rejects.toThrow(UnknownVariantError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects formats left off for a dish that is not on the menu', async () => {
    givenCatalogue(dishWithVariantsAdded());
    const command = new SetMarketDayMenu({ vendorId: 'vendor-1', itemIds: ['item-1'], leftOffVariantIds: { pizza: ['grande-id'] }, marketId: 'market-1', date: SATURDAY });

    await expect(() => handler.execute(command)).rejects.toThrow(ItemNotPlannedError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects a dish kept on the menu with every format left off', async () => {
    givenCatalogue(dishWithVariantsAdded());

    await expect(() => handler.execute(pizzaWithout('petite-id', 'grande-id'))).rejects.toThrow(DishLeftWithoutVariantsError);
    expect(store.newEvents()).toEqual([]);
  });

  it('raises nothing when the menu is unchanged', async () => {
    given(SATURDAY, menuSet(SATURDAY, 'item-1', 'item-2'));

    await handler.execute(TestSetMarketDayMenu.valid());

    expect(store.newEvents()).toEqual([]);
  });

  it('rejects an item that is not in the catalogue', async () => {
    const command = TestSetMarketDayMenu.with({ itemIds: ['item-1', 'not-in-catalogue'] });

    await expect(() => handler.execute(command)).rejects.toThrow(NoSuchItemError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects an item that has been retired', async () => {
    store.seedWith(catalogueStream('vendor-1'), [itemRetired('item-2')], { vendorId: 'vendor-1' });

    const command = TestSetMarketDayMenu.with({ itemIds: ['item-1', 'item-2'] });

    await expect(() => handler.execute(command)).rejects.toThrow(NoSuchItemError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects a menu for a market day in the past', async () => {
    const command = TestSetMarketDayMenu.with({ date: LAST_SATURDAY });

    await expect(() => handler.execute(command)).rejects.toThrow(MarketDayInThePastError);
    expect(store.newEvents()).toEqual([]);
  });

  it('sets the menu for a market day happening today', async () => {
    await handler.execute(TestSetMarketDayMenu.with({ date: TODAY }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'MarketDayMenuSet',
        payload: { itemIds: ['item-1', 'item-2'], marketId: 'market-1', date: TODAY },
      }),
    ]);
  });

  // An ended day is never closed by the clock (decision 54), so a vendor who packed up
  // without tapping close can still correct the menu the bilan will be read against.
  it("sets the menu for today once the market's hours have ended, as long as the day is not closed", async () => {
    givenCalendar(scheduledOn({ day: 'FRI', startTime: '07:00', endTime: '10:00' }));

    await setMenu(TODAY, 'item-1');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'MarketDayMenuSet', payload: { itemIds: ['item-1'], marketId: 'market-1', date: TODAY } }),
    ]);
  });

  // Editing a closed day would clear its sold-out items, wiping the service-phase
  // record the day's outcomes are about to be read from (decision 29).
  it('rejects editing the menu once the day is closed', async () => {
    given(TODAY, menuSet(TODAY, 'item-1'), closed(TODAY));

    await expect(() => setMenu(TODAY, 'item-2')).rejects.toThrow(MarketDayClosedError);
    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    '',
    '   ',
  ])('rejects an empty item id: "%s"', async (itemId) => {
    const command = TestSetMarketDayMenu.with({ itemIds: [itemId] });

    await expect(() => handler.execute(command)).rejects.toThrow(EmptyValueError);
    expect(store.newEvents()).toEqual([]);
  });

  it('clears the menu', async () => {
    given(SATURDAY, menuSet(SATURDAY, 'item-1', 'item-2'));

    await handler.execute(TestSetMarketDayMenu.with({ itemIds: [] }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'MarketDayMenuSet',
        payload: { itemIds: [], marketId: 'market-1', date: SATURDAY },
      }),
    ]);
  });

  it('raises nothing when the menu is reordered', async () => {
    given(SATURDAY, menuSet(SATURDAY, 'item-1', 'item-2'));

    await handler.execute(TestSetMarketDayMenu.with({ itemIds: ['item-2', 'item-1'] }));

    expect(store.newEvents()).toEqual([]);
  });

  // A persisted address, not an implementation detail: once vendors have set menus, an
  // edit here orphans every stream they wrote.
  it('addresses the market day by vendor, market and date', async () => {
    await handler.execute(TestSetMarketDayMenu.valid());

    expect(store.newEvents().map(event => event.streamId))
      .toEqual([`market-day/vendor-1/market-1/${SATURDAY}`]);
  });

  it('collapses a repeated item into a single menu entry', async () => {
    await handler.execute(TestSetMarketDayMenu.with({ itemIds: ['item-1', 'item-2', 'item-1'] }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'MarketDayMenuSet',
        payload: { itemIds: ['item-1', 'item-2'], marketId: 'market-1', date: SATURDAY },
      }),
    ]);
  });
});
