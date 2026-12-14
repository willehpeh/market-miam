import { beforeEach, describe, expect, it } from 'vitest';
import { UncollectedOrders, UncollectedOrdersStore, VendorMarketDay } from '@market-miam/ordering';

type Store = UncollectedOrders & UncollectedOrdersStore;

const uncollected = (orderId: string, date = '2026-11-21') => ({ vendorId: 'v1', marketId: 'market-1', date, orderId });

const day = (date: string) => VendorMarketDay.from({ vendorId: 'v1', marketId: 'market-1', date });

export function uncollectedOrdersContract(name: string, create: () => Store): void {
  describe(`UncollectedOrders contract: ${name}`, () => {
    let orders: Store;

    beforeEach(() => {
      orders = create();
    });

    it('lists each day holding orders not collected once', async () => {
      await orders.add(uncollected('order-1'));
      await orders.add(uncollected('order-2'));
      await orders.add(uncollected('order-3', '2026-11-28'));

      expect(await orders.days()).toEqual([day('2026-11-21'), day('2026-11-28')]);
    });

    it('no longer lists a day whose one order was removed', async () => {
      await orders.add(uncollected('order-1'));

      await orders.remove('order-1');

      expect(await orders.days()).toEqual([]);
    });
  });
}
