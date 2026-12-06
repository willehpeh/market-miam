import { describe, expect, it } from 'vitest';
import { OrdersFacade } from './orders.facade';
import { ListedOrderView } from './listed-order';

export interface OrdersUnderTest {
  orders: OrdersFacade;
  loadAnswered(marketId: string, answer: ListedOrderView[]): void;
  loadFailed(marketId: string): void;
}

const BOURGUIGNON: ListedOrderView = { number: 1, lines: [{ name: 'Bourguignon', quantity: 1 }], total: 1300, receivedAt: '11:42' };

export function ordersContract(name: string, create: () => OrdersUnderTest): void {
  describe(`Orders facade contract: ${name}`, () => {
    it('holds no orders before it loads', () => {
      const { orders } = create();

      expect(orders.today()).toEqual([]);
    });

    it('holds the orders of the market it loaded', () => {
      const { orders, loadAnswered } = create();

      loadAnswered('market-1', [BOURGUIGNON]);

      expect(orders.today()).toEqual([BOURGUIGNON]);
    });

    it('says it could not read today’s orders when the api fails', () => {
      const { orders, loadFailed } = create();

      loadFailed('market-1');

      expect(orders.failed()).toBe(true);
    });

    it('keeps the orders it holds when a later read fails', () => {
      const { orders, loadAnswered, loadFailed } = create();
      loadAnswered('market-1', [BOURGUIGNON]);

      loadFailed('market-1');

      expect(orders.today()).toEqual([BOURGUIGNON]);
    });

    it('no longer says it could not read today’s orders once a later read succeeds', () => {
      const { orders, loadAnswered, loadFailed } = create();
      loadFailed('market-1');

      loadAnswered('market-1', [BOURGUIGNON]);

      expect(orders.failed()).toBe(false);
    });
  });
}
