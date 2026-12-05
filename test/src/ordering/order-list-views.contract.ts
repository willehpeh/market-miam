import { beforeEach, describe, expect, it } from 'vitest';
import { ListedOrder, OrderListViews, OrderListViewStore } from '@market-miam/ordering';

type Store = OrderListViews & OrderListViewStore;

const listedOrder = (number: number): ListedOrder => ({
  number,
  lines: [{ dishId: 'dish-id', name: 'Dish', quantity: 1, unitPrice: 1250 }],
  receivedAt: '2026-11-21T09:00:00.000Z',
  status: 'awaiting-answer',
});

export function orderListViewsContract(name: string, create: () => Store): void {
  describe(`OrderListViews contract: ${name}`, () => {
    let store: Store;

    beforeEach(() => {
      store = create();
    });

    it('lists an order at another market that day apart', async () => {
      await store.add('v1', 'market-1', '2026-11-21', listedOrder(1));
      await store.add('v1', 'market-2', '2026-11-21', listedOrder(1));

      expect(await store.forMarketDay('v1', 'market-1', '2026-11-21')).toEqual([listedOrder(1)]);
    });
  });
}
