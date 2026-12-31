import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { DishWithoutVariantsError, MarkVariantAsSoldOut, MarkVariantAsSoldOutHandler, MarketDayClosedError, MarketDayNotTodayError, ItemNotPlannedError, NoSuchItemError, UnknownVariantError, VariantNotPlannedError } from '@market-miam/market-days';
import { marketDayHarness } from '../market-day-harness';
import { dishWithVariantsAdded, itemRetired } from '../catalogue-events';
import { closed, menuSet, menuSetLeavingOff, variantSoldOut } from '../market-day-events';
import { SATURDAY, TODAY } from '../set-market-day-menu/test-data';

describe('Mark Variant As Sold Out', () => {
  let store: InMemoryEventStore;
  let given: (date: string, ...history: DomainEvent[]) => void;
  let givenCatalogue: (...history: DomainEvent[]) => void;
  let markSoldOut: (date: string, variantId: string, itemId?: string) => Promise<void>;

  beforeEach(() => {
    const { marketDays, catalogues, clock, ...harness } = marketDayHarness();
    ({ store, given, givenCatalogue } = harness);
    givenCatalogue(dishWithVariantsAdded());
    markSoldOut = (date, variantId, itemId = 'pizza') =>
      new MarkVariantAsSoldOutHandler(marketDays, catalogues, clock)
        .execute(new MarkVariantAsSoldOut('vendor-1', itemId, variantId, 'market-1', date));
  });

  it("marks a variant of a dish on today's menu as sold out", async () => {
    given(TODAY, menuSet(TODAY, 'pizza'));

    await markSoldOut(TODAY, 'grande-id');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'VariantMarkedAsSoldOut',
        payload: { itemId: 'pizza', variantId: 'grande-id', marketId: 'market-1', date: TODAY, time: '11:00', soldOutAt: `${TODAY}T09:00:00.000Z` },
      }),
    ]);
  });

  it('records the instant a format sold out, for Ordering to set it against an order’s placing', async () => {
    given(TODAY, menuSet(TODAY, 'pizza'));

    await markSoldOut(TODAY, 'grande-id');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'VariantMarkedAsSoldOut', payload: expect.objectContaining({ soldOutAt: `${TODAY}T09:00:00.000Z` }) }),
    ]);
  });

  it('takes a second sold-out mark as a no-op, appending nothing', async () => {
    given(TODAY, menuSet(TODAY, 'pizza'), variantSoldOut(TODAY, 'pizza', 'grande-id'));

    await markSoldOut(TODAY, 'grande-id');

    expect(store.newEvents()).toEqual([]);
  });

  it("rejects a variant left off today's menu", async () => {
    given(TODAY, menuSetLeavingOff(TODAY, 'pizza', 'grande-id'));

    await expect(() => markSoldOut(TODAY, 'grande-id')).rejects.toThrow(VariantNotPlannedError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects a dish without variants', async () => {
    given(TODAY, menuSet(TODAY, 'item-1'));

    await expect(() => markSoldOut(TODAY, 'grande-id', 'item-1')).rejects.toThrow(DishWithoutVariantsError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects a variant the dish does not offer', async () => {
    given(TODAY, menuSet(TODAY, 'pizza'));

    await expect(() => markSoldOut(TODAY, 'moyenne-id')).rejects.toThrow(UnknownVariantError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects a dish retired while on the menu', async () => {
    given(TODAY, menuSet(TODAY, 'pizza'));
    givenCatalogue(itemRetired('pizza'));

    await expect(() => markSoldOut(TODAY, 'grande-id')).rejects.toThrow(NoSuchItemError);
    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    { when: "on a dish not on the day's menu", date: TODAY, history: [menuSet(TODAY, 'item-1')], error: ItemNotPlannedError },
    { when: 'on a day not today', date: SATURDAY, history: [menuSet(SATURDAY, 'pizza')], error: MarketDayNotTodayError },
    { when: 'once the day is closed', date: TODAY, history: [menuSet(TODAY, 'pizza'), closed(TODAY)], error: MarketDayClosedError },
  ])('rejects a mark $when, as for a dish', async ({ date, history, error }) => {
    given(date, ...history);

    await expect(() => markSoldOut(date, 'grande-id')).rejects.toThrow(error);
    expect(store.newEvents()).toEqual([]);
  });

  it('marks a variant sold out again once its dish returns to the menu', async () => {
    given(TODAY, menuSet(TODAY, 'pizza'), variantSoldOut(TODAY, 'pizza', 'grande-id'), menuSet(TODAY, 'item-1'), menuSet(TODAY, 'pizza'));

    await markSoldOut(TODAY, 'grande-id');

    expect(store.newEvents()).toEqual([expect.objectContaining({ type: 'VariantMarkedAsSoldOut' })]);
  });
});
