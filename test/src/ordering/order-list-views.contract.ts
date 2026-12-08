import { beforeEach, describe, expect, it } from 'vitest';
import { OrderListViews, OrderListViewStore } from '@market-miam/ordering';
import { listedOrder, vendorMarketDay } from './order-list/test-data';

type Store = OrderListViews & OrderListViewStore;

export function orderListViewsContract(name: string, create: () => Store): void {
  describe(`OrderListViews contract: ${name}`, () => {
    let store: Store;

    beforeEach(() => {
      store = create();
    });

    it('lists an order at another market that day apart', async () => {
      await store.add(vendorMarketDay('v1', 'market-1', '2026-11-21'), listedOrder(1));
      await store.add(vendorMarketDay('v1', 'market-2', '2026-11-21'), listedOrder(1));

      expect(await store.forMarketDay(vendorMarketDay('v1', 'market-1', '2026-11-21'))).toEqual([listedOrder(1)]);
    });

    it('lists a market day’s orders by number, whatever order they were kept in', async () => {
      await store.add(vendorMarketDay('v1', 'market-1', '2026-11-21'), listedOrder(2));
      await store.add(vendorMarketDay('v1', 'market-1', '2026-11-21'), listedOrder(1));

      expect(await store.forMarketDay(vendorMarketDay('v1', 'market-1', '2026-11-21'))).toEqual([listedOrder(1), listedOrder(2)]);
    });

    it('lists an order with the name its customer gave', async () => {
      await store.add(vendorMarketDay('v1', 'market-1', '2026-11-21'), { ...listedOrder(1), customerName: 'Marie' });

      expect(await store.forMarketDay(vendorMarketDay('v1', 'market-1', '2026-11-21'))).toEqual([{ ...listedOrder(1), customerName: 'Marie' }]);
    });
  });
}
