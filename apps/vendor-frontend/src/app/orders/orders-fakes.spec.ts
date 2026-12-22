import { ordersContract } from './orders.contract';
import { FakeOrdersFacade } from './fake.orders.facade';

ordersContract('the fake', () => {
  const orders = new FakeOrdersFacade();
  orders.answerCodesLater();
  return {
    orders,
    loadAnswered: (marketId, answer) => {
      orders.goReachable();
      orders.holding(marketId, answer);
      orders.load(marketId);
    },
    loadFailed: (marketId) => {
      orders.goUnreachable();
      orders.load(marketId);
    },
    answerTaken: () => {
      orders.goReachable();
      orders.sendHeldAnswers();
    },
    answerRefused: (_marketId, _orderId, refused) => {
      orders.goReachable();
      orders.refusingAnswers(refused);
      orders.sendHeldAnswers();
    },
    answerFailed: () => {
      orders.goUnreachable();
      orders.sendHeldAnswers();
    },
    handOverFailed: () => {
      orders.goUnreachable();
      orders.sendHandOvers();
    },
    answeringCode: (code, answer) => orders.answeringCode(code, answer),
    limitingCodes: () => orders.limitingCodes(),
    codesUnreachable: () => orders.goUnreachable(),
    codeAnswered: () => orders.answerHeldCodes(),
    pauseRead: (marketId, pause) => {
      orders.goReachable();
      orders.pausing(marketId, pause);
      orders.loadOnlineOrdersPause(marketId);
    },
    pauseReadFailed: (marketId) => {
      orders.goUnreachable();
      orders.loadOnlineOrdersPause(marketId);
    },
  };
});
