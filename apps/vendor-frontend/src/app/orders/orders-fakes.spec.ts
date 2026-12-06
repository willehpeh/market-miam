import { ordersContract } from './orders.contract';
import { FakeOrdersFacade } from './fake.orders.facade';

ordersContract('the fake', () => {
  const orders = new FakeOrdersFacade();
  return {
    orders,
    loadAnswered: (marketId, answer) => {
      orders.holding(marketId, answer);
      orders.load(marketId);
    },
    loadFailed: (marketId) => {
      orders.goUnreachable();
      orders.load(marketId);
    },
  };
});
