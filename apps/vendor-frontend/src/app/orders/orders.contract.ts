import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OrdersFacade } from './orders.facade';
import { ListedOrderView } from './listed-order';
import { listedOrder } from './listed-order.builder';
import { CodeAnswer } from './code-entry';
import { OnlineOrdersPauseView } from './online-orders-pause';

export interface OrdersUnderTest {
  orders: OrdersFacade;
  loadAnswered(marketId: string, answer: ListedOrderView[]): void;
  loadFailed(marketId: string): void;
  answerTaken(marketId: string, orderId: string): void;
  answerRefused(marketId: string, orderId: string, refused: string): void;
  answerFailed(marketId: string, orderId: string): void;
  handOverFailed(marketId: string, orderId: string): void;
  answeringCode(code: string, answer: CodeAnswer): void;
  limitingCodes(): void;
  codesUnreachable(): void;
  codeAnswered(marketId: string): void;
  pauseRead(marketId: string, pause: OnlineOrdersPauseView): void;
  pauseReadFailed(marketId: string): void;
}

const BOURGUIGNON = listedOrder();

export function ordersContract(name: string, create: () => OrdersUnderTest): void {
  describe(`Orders facade contract: ${name}`, () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('holds no pause of online orders before it loads', () => {
      const { orders } = create();

      expect(orders.onlineOrdersPause('market-1')()).toEqual({ kind: 'none' });
    });

    it.each<[string, OnlineOrdersPauseView]>([
      ['timed', { kind: 'timed', until: '2026-08-15T10:10:00.000Z' }],
      ['until resumed', { kind: 'until-resumed' }],
    ])('holds the pause its market’s read answered, %s', (_, pause) => {
      const { orders, pauseRead } = create();

      pauseRead('market-1', pause);

      expect(orders.onlineOrdersPause('market-1')()).toEqual(pause);
    });

    it('keeps each market’s pause apart', () => {
      const { orders, pauseRead } = create();

      pauseRead('market-1', { kind: 'until-resumed' });

      expect(orders.onlineOrdersPause('market-2')()).toEqual({ kind: 'none' });
    });

    it('holds no pause when its read fails', () => {
      const { orders, pauseRead, pauseReadFailed } = create();
      pauseRead('market-1', { kind: 'until-resumed' });

      pauseReadFailed('market-1');

      expect(orders.onlineOrdersPause('market-1')()).toEqual({ kind: 'none' });
    });

    it('holds no orders before it loads', () => {
      const { orders } = create();

      expect(orders.today('market-1')()).toEqual([]);
    });

    it('holds the orders of the market it loaded', () => {
      const { orders, loadAnswered } = create();

      loadAnswered('market-1', [BOURGUIGNON]);

      expect(orders.today('market-1')()).toEqual([BOURGUIGNON]);
    });

    it('says it could not read today’s orders when the api fails', () => {
      const { orders, loadFailed } = create();

      loadFailed('market-1');

      expect(orders.failed('market-1')()).toBe(true);
    });

    it('holds each market’s orders apart', () => {
      const { orders, loadAnswered } = create();
      const atAnotherMarket = listedOrder({ number: 2 });

      loadAnswered('market-1', [BOURGUIGNON]);
      loadAnswered('market-2', [atAnotherMarket]);

      expect(orders.today('market-1')()).toEqual([BOURGUIGNON]);
      expect(orders.today('market-2')()).toEqual([atAnotherMarket]);
    });

    it('counts the new orders it holds for a market', () => {
      const { orders, loadAnswered } = create();

      loadAnswered('market-1', [BOURGUIGNON, listedOrder({ number: 2 })]);

      expect(orders.newOrderCount('market-1')()).toBe(2);
    });

    it('counts only the orders awaiting an answer', () => {
      const { orders, loadAnswered } = create();

      loadAnswered('market-1', [BOURGUIGNON, listedOrder({ number: 2, state: 'accepted' })]);

      expect(orders.newOrderCount('market-1')()).toBe(1);
    });

    it.each(['accept', 'refuse'] as const)('counts no order whose %s is not sent yet', (answer) => {
      const { orders, loadAnswered } = create();
      loadAnswered('market-1', [BOURGUIGNON, listedOrder({ orderId: 'order-2', number: 2 })]);

      orders[answer]('market-1', BOURGUIGNON.orderId);

      expect(orders.newOrderCount('market-1')()).toBe(1);
    });

    it('lists an order just accepted with its accept unsent', () => {
      const { orders, loadAnswered } = create();
      loadAnswered('market-1', [BOURGUIGNON]);

      orders.accept('market-1', BOURGUIGNON.orderId);

      expect(orders.today('market-1')()).toEqual([{ ...BOURGUIGNON, unsentAnswer: 'accept' }]);
    });

    it('lists an order just refused with its refuse unsent', () => {
      const { orders, loadAnswered } = create();
      loadAnswered('market-1', [BOURGUIGNON]);

      orders.refuse('market-1', BOURGUIGNON.orderId);

      expect(orders.today('market-1')()).toEqual([{ ...BOURGUIGNON, unsentAnswer: 'refuse' }]);
    });

    it('lists an order with no unsent answer once it is taken back', () => {
      const { orders, loadAnswered } = create();
      loadAnswered('market-1', [BOURGUIGNON]);
      orders.accept('market-1', BOURGUIGNON.orderId);

      orders.takeBack(BOURGUIGNON.orderId);

      expect(orders.today('market-1')()).toEqual([BOURGUIGNON]);
    });

    it('lists an accept the api took as accepted while the list still awaits an answer', () => {
      const { orders, loadAnswered, answerTaken } = create();
      loadAnswered('market-1', [BOURGUIGNON]);
      orders.accept('market-1', BOURGUIGNON.orderId);

      answerTaken('market-1', BOURGUIGNON.orderId);
      loadAnswered('market-1', [BOURGUIGNON]);

      expect(orders.today('market-1')()).toEqual([{ ...BOURGUIGNON, state: 'accepted' }]);
    });

    it('lists a refuse the api took as refused while the list still awaits an answer', () => {
      const { orders, loadAnswered, answerTaken } = create();
      loadAnswered('market-1', [BOURGUIGNON]);
      orders.refuse('market-1', BOURGUIGNON.orderId);

      answerTaken('market-1', BOURGUIGNON.orderId);
      loadAnswered('market-1', [BOURGUIGNON]);

      expect(orders.today('market-1')()).toEqual([{ ...BOURGUIGNON, state: 'refused' }]);
    });

    it('lists an order as the list says once it no longer awaits an answer, over an answer the api took', () => {
      const { orders, loadAnswered, answerTaken } = create();
      loadAnswered('market-1', [BOURGUIGNON]);
      orders.accept('market-1', BOURGUIGNON.orderId);
      answerTaken('market-1', BOURGUIGNON.orderId);

      loadAnswered('market-1', [{ ...BOURGUIGNON, state: 'paid' }]);

      expect(orders.today('market-1')()).toEqual([{ ...BOURGUIGNON, state: 'paid' }]);
    });

    it.each(['cancelled', 'expired'])('lists an order %s as the api said, refusing an answer, while the list still awaits one', (refused) => {
      const { orders, loadAnswered, answerRefused } = create();
      loadAnswered('market-1', [BOURGUIGNON]);
      orders.accept('market-1', BOURGUIGNON.orderId);

      answerRefused('market-1', BOURGUIGNON.orderId, refused);
      loadAnswered('market-1', [BOURGUIGNON]);

      expect(orders.today('market-1')()).toEqual([{ ...BOURGUIGNON, state: refused }]);
    });

    it('lists an order the api says already accepted, refusing an answer, as accepted while the list still awaits one', () => {
      const { orders, loadAnswered, answerRefused } = create();
      loadAnswered('market-1', [BOURGUIGNON]);
      orders.accept('market-1', BOURGUIGNON.orderId);

      answerRefused('market-1', BOURGUIGNON.orderId, 'already-accepted');
      loadAnswered('market-1', [BOURGUIGNON]);

      expect(orders.today('market-1')()).toEqual([{ ...BOURGUIGNON, state: 'accepted' }]);
    });

    it('lists no order dismissed, though a later read lists it', () => {
      const cancelled = { ...BOURGUIGNON, state: 'cancelled' };
      const { orders, loadAnswered } = create();
      loadAnswered('market-1', [cancelled]);

      orders.dismiss(cancelled.orderId);
      loadAnswered('market-1', [cancelled]);

      expect(orders.today('market-1')()).toEqual([]);
    });

    it('lists an order whose answer could not be sent as awaiting one, failed to send', () => {
      const { orders, loadAnswered, answerFailed } = create();
      loadAnswered('market-1', [BOURGUIGNON]);
      orders.accept('market-1', BOURGUIGNON.orderId);

      answerFailed('market-1', BOURGUIGNON.orderId);

      expect(orders.today('market-1')()).toEqual([{ ...BOURGUIGNON, failedToSend: true }]);
    });

    it('no longer marks an answer as failed to send once the vendor answers again', () => {
      const { orders, loadAnswered, answerFailed } = create();
      loadAnswered('market-1', [BOURGUIGNON]);
      orders.accept('market-1', BOURGUIGNON.orderId);
      answerFailed('market-1', BOURGUIGNON.orderId);

      orders.refuse('market-1', BOURGUIGNON.orderId);
      orders.takeBack(BOURGUIGNON.orderId);

      expect(orders.today('market-1')()).toEqual([BOURGUIGNON]);
    });

    it('lists a paid order handed over without its code as collected at once', () => {
      const paid = { ...BOURGUIGNON, state: 'paid' };
      const { orders, loadAnswered } = create();
      loadAnswered('market-1', [paid]);

      orders.handOverWithoutCode('market-1', paid.orderId);

      expect(orders.today('market-1')()).toEqual([{ ...paid, state: 'collected-without-code' }]);
    });

    it('keeps an order handed over without its code collected through a read still listing it paid', () => {
      const paid = { ...BOURGUIGNON, state: 'paid' };
      const { orders, loadAnswered } = create();
      loadAnswered('market-1', [paid]);
      orders.handOverWithoutCode('market-1', paid.orderId);

      loadAnswered('market-1', [paid]);

      expect(orders.today('market-1')()).toEqual([{ ...paid, state: 'collected-without-code' }]);
    });

    it('lists an order whose hand-over could not be sent as paid, failed to send', () => {
      const paid = { ...BOURGUIGNON, state: 'paid' };
      const { orders, loadAnswered, handOverFailed } = create();
      loadAnswered('market-1', [paid]);
      orders.handOverWithoutCode('market-1', paid.orderId);

      handOverFailed('market-1', paid.orderId);

      expect(orders.today('market-1')()).toEqual([{ ...paid, failedToSend: true }]);
    });

    it('answers a code entered with its outcome and the order', () => {
      const collected: CodeAnswer = { outcome: 'collected', order: { number: 12, lines: [{ name: 'Bourguignon', quantity: 1 }] } };
      const { orders, answeringCode, codeAnswered } = create();
      answeringCode('123456', collected);

      orders.enterCode('market-1', '123456');
      codeAnswered('market-1');

      expect(orders.codeEntry('market-1')()).toEqual({ code: '123456', ...collected });
    });

    it('forgets the last answer while another code is being checked', () => {
      const { orders, codeAnswered } = create();
      orders.enterCode('market-1', '123456');
      codeAnswered('market-1');

      orders.enterCode('market-1', '123456');

      expect(orders.codeEntry('market-1')()).toBeUndefined();
    });

    it('answers a code matching nothing as unmatched', () => {
      const { orders, codeAnswered } = create();

      orders.enterCode('market-1', '123456');
      codeAnswered('market-1');

      expect(orders.codeEntry('market-1')()).toEqual({ code: '123456', outcome: 'unmatched' });
    });

    it('answers too many codes in a row as such', () => {
      const { orders, limitingCodes, codeAnswered } = create();
      limitingCodes();

      orders.enterCode('market-1', '123456');
      codeAnswered('market-1');

      expect(orders.codeEntry('market-1')()).toEqual({ code: '123456', outcome: 'too-many' });
    });

    it('answers a code that could not be sent as failed to send', () => {
      const { orders, codesUnreachable, codeAnswered } = create();
      codesUnreachable();

      orders.enterCode('market-1', '123456');
      codeAnswered('market-1');

      expect(orders.codeEntry('market-1')()).toEqual({ code: '123456', outcome: 'failed-to-send' });
    });

    it('keeps an accept unsent through a later read', () => {
      const { orders, loadAnswered } = create();
      loadAnswered('market-1', [BOURGUIGNON]);
      orders.accept('market-1', BOURGUIGNON.orderId);

      loadAnswered('market-1', [BOURGUIGNON]);

      expect(orders.today('market-1')()).toEqual([{ ...BOURGUIGNON, unsentAnswer: 'accept' }]);
    });

    it('keeps the orders it holds when a later read fails', () => {
      const { orders, loadAnswered, loadFailed } = create();
      loadAnswered('market-1', [BOURGUIGNON]);

      loadFailed('market-1');

      expect(orders.today('market-1')()).toEqual([BOURGUIGNON]);
    });

    it('no longer says it could not read today’s orders once a later read succeeds', () => {
      const { orders, loadAnswered, loadFailed } = create();
      loadFailed('market-1');

      loadAnswered('market-1', [BOURGUIGNON]);

      expect(orders.failed('market-1')()).toBe(false);
    });
  });
}
