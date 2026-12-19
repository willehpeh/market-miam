import { beforeEach, describe, expect, it } from 'vitest';
import { LocalDate } from '@market-miam/common';
import { OrderId, OrderListViews, OrderListViewStore } from '@market-miam/ordering';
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
      await store.add(vendorMarketDay('v1', 'market-2', '2026-11-21'), { ...listedOrder(1), orderId: 'order-at-market-2' });

      expect(await store.forMarketDay(vendorMarketDay('v1', 'market-1', '2026-11-21'))).toEqual([listedOrder(1)]);
    });

    it('lists a market day’s orders by number, whatever order they were kept in', async () => {
      await store.add(vendorMarketDay('v1', 'market-1', '2026-11-21'), listedOrder(2));
      await store.add(vendorMarketDay('v1', 'market-1', '2026-11-21'), listedOrder(1));

      expect(await store.forMarketDay(vendorMarketDay('v1', 'market-1', '2026-11-21'))).toEqual([listedOrder(1), listedOrder(2)]);
    });

    it('keeps an order’s latest state, by its ID', async () => {
      await store.add(vendorMarketDay('v1', 'market-1', '2026-11-21'), listedOrder(1));
      await store.add(vendorMarketDay('v1', 'market-1', '2026-11-21'), listedOrder(2));

      await store.changeState(new OrderId('order-1'), 'accepted');
      await store.changeState(new OrderId('order-1'), 'paid');

      expect(await store.forMarketDay(vendorMarketDay('v1', 'market-1', '2026-11-21'))).toEqual([
        { ...listedOrder(1), state: 'paid' },
        listedOrder(2),
      ]);
    });

    it('keeps the times an order was accepted, cancelled and collected through its later states', async () => {
      await store.add(vendorMarketDay('v1', 'market-1', '2026-11-21'), listedOrder(1));
      await store.add(vendorMarketDay('v1', 'market-1', '2026-11-21'), listedOrder(2));

      await store.changeState(new OrderId('order-1'), 'accepted', { acceptedAt: '10:03' });
      await store.changeState(new OrderId('order-1'), 'paid');
      await store.changeState(new OrderId('order-1'), 'collected', { collectedAt: '10:20' });
      await store.changeState(new OrderId('order-2'), 'cancelled', { cancelledAt: '10:05' });

      expect(await store.forMarketDay(vendorMarketDay('v1', 'market-1', '2026-11-21'))).toEqual([
        { ...listedOrder(1), state: 'collected', acceptedAt: '10:03', collectedAt: '10:20' },
        { ...listedOrder(2), state: 'cancelled', cancelledAt: '10:05' },
      ]);
    });

    it('lists an order with the name its customer gave', async () => {
      await store.add(vendorMarketDay('v1', 'market-1', '2026-11-21'), { ...listedOrder(1), customerName: 'Marie' });

      expect(await store.forMarketDay(vendorMarketDay('v1', 'market-1', '2026-11-21'))).toEqual([{ ...listedOrder(1), customerName: 'Marie' }]);
    });

    it('erases the customer names of every market day through a date, keeping a later day’s', async () => {
      await store.add(vendorMarketDay('v1', 'market-1', '2026-11-21'), { ...listedOrder(1), customerName: 'Marie' });
      await store.add(vendorMarketDay('v1', 'market-1', '2026-11-22'), { ...listedOrder(1), orderId: 'order-next-day', customerName: 'Paul' });

      await store.eraseCustomerNamesThrough(new LocalDate('2026-11-21'));

      expect(await store.forMarketDay(vendorMarketDay('v1', 'market-1', '2026-11-21'))).toEqual([listedOrder(1)]);
      expect(await store.forMarketDay(vendorMarketDay('v1', 'market-1', '2026-11-22'))).toEqual([{ ...listedOrder(1), orderId: 'order-next-day', customerName: 'Paul' }]);
    });
  });
}
