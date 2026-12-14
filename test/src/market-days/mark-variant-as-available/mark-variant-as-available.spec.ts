import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import {
  DishWithoutVariantsError,
  ItemNotPlannedError,
  MarketDayClosedError,
  MarketDayNotTodayError,
  MarkVariantAsAvailable,
  MarkVariantAsAvailableHandler,
  NoSuchItemError,
  UnknownVariantError,
} from '@market-miam/market-days';
import { marketDayHarness } from '../market-day-harness';
import { itemAdded, itemRetired } from '../catalogue-events';
import { closed, menuSet, variantAvailable, variantSoldOut } from '../market-day-events';
import { SATURDAY, TODAY } from '../set-market-day-menu/test-data';

const pizza = itemAdded('pizza', { price: undefined, variants: [
  { id: 'petite-id', name: 'Petite', description: '', price: 900 },
  { id: 'grande-id', name: 'Grande', description: '', price: 1200 },
] });

describe('Mark Variant As Available', () => {
  let store: InMemoryEventStore;
  let given: (date: string, ...history: DomainEvent[]) => void;
  let givenCatalogue: (...history: DomainEvent[]) => void;
  let markAvailable: (date: string, variantId: string, itemId?: string) => Promise<void>;

  beforeEach(() => {
    const { marketDays, catalogues, clock, ...harness } = marketDayHarness();
    ({ store, given, givenCatalogue } = harness);
    givenCatalogue(pizza);
    markAvailable = (date, variantId, itemId = 'pizza') =>
      new MarkVariantAsAvailableHandler(marketDays, catalogues, clock)
        .execute(new MarkVariantAsAvailable('vendor-1', itemId, variantId, 'market-1', date));
  });

  it('marks a sold-out variant as available again', async () => {
    given(TODAY, menuSet(TODAY, 'pizza'), variantSoldOut(TODAY, 'pizza', 'grande-id'));

    await markAvailable(TODAY, 'grande-id');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'VariantMarkedAsAvailable',
        payload: { itemId: 'pizza', variantId: 'grande-id', marketId: 'market-1', date: TODAY, time: '11:00' },
      }),
    ]);
  });

  it.each([
    { when: 'never marked sold out', history: [menuSet(TODAY, 'pizza')] },
    { when: 'already marked available again', history: [menuSet(TODAY, 'pizza'), variantSoldOut(TODAY, 'pizza', 'grande-id'), variantAvailable(TODAY, 'pizza', 'grande-id')] },
  ])('takes a mark on a variant $when as a no-op, appending nothing', async ({ history }) => {
    given(TODAY, ...history);

    await markAvailable(TODAY, 'grande-id');

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    { when: 'on a dish without variants', itemId: 'item-1', date: TODAY, history: [menuSet(TODAY, 'item-1')], retired: [], error: DishWithoutVariantsError },
    { when: 'on a variant the dish does not offer', variantId: 'moyenne-id', date: TODAY, history: [menuSet(TODAY, 'pizza')], retired: [], error: UnknownVariantError },
    { when: 'on a dish retired while on the menu', date: TODAY, history: [menuSet(TODAY, 'pizza')], retired: [itemRetired('pizza')], error: NoSuchItemError },
    { when: "on a dish not on the day's menu", date: TODAY, history: [menuSet(TODAY, 'item-1')], retired: [], error: ItemNotPlannedError },
    { when: 'on a day not today', date: SATURDAY, history: [menuSet(SATURDAY, 'pizza')], retired: [], error: MarketDayNotTodayError },
    { when: 'once the day is closed', date: TODAY, history: [menuSet(TODAY, 'pizza'), closed(TODAY)], retired: [], error: MarketDayClosedError },
  ])('rejects a mark $when, as a sold-out mark is', async ({ itemId, variantId, date, history, retired, error }) => {
    given(date, ...history);
    givenCatalogue(...retired);

    await expect(() => markAvailable(date, variantId ?? 'grande-id', itemId)).rejects.toThrow(error);
    expect(store.newEvents()).toEqual([]);
  });
});
