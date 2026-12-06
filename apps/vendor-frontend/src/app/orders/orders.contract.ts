import { describe, expect, it } from 'vitest';
import { OrdersFacade } from './orders.facade';
import { ListedOrderView } from './listed-order';

export interface OrdersUnderTest {
  orders: OrdersFacade;
  loadAnswered(marketId: string, answer: ListedOrderView[]): void;
}

const BOURGUIGNON: ListedOrderView = { number: 1, lines: [{ name: 'Bourguignon' }] };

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
  });
}
