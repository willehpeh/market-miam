import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { MarkVariantAsAvailable, MarkVariantAsAvailableHandler } from '@market-miam/market-days';
import { marketDayHarness } from '../market-day-harness';
import { itemAdded } from '../catalogue-events';
import { menuSet, variantSoldOut } from '../market-day-events';
import { TODAY } from '../set-market-day-menu/test-data';

const pizza = itemAdded('pizza', { price: undefined, variants: [
  { id: 'petite-id', name: 'Petite', description: '', price: 900 },
  { id: 'grande-id', name: 'Grande', description: '', price: 1200 },
] });

describe('Mark Variant As Available', () => {
  let store: InMemoryEventStore;
  let given: (date: string, ...history: DomainEvent[]) => void;
  let markAvailable: (date: string, variantId: string, itemId?: string) => Promise<void>;

  beforeEach(() => {
    const { marketDays, catalogues, clock, givenCatalogue, ...harness } = marketDayHarness();
    ({ store, given } = harness);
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
});
