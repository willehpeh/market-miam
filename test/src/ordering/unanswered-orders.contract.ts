import { beforeEach, describe, expect, it } from 'vitest';
import { Instant } from '@market-miam/common';
import { OrderId, UnansweredOrder, UnansweredOrders, UnansweredOrdersStore } from '@market-miam/ordering';
import { VendorId } from '@market-miam/shared-kernel';

type Store = UnansweredOrders & UnansweredOrdersStore & { awaitingAnswerFrom(vendorId: VendorId): Promise<UnansweredOrder[]> };

const unanswered = (orderId: string, answerBy: string) => ({ vendorId: 'v1', marketId: 'market-1', date: '2026-11-21', orderId, answerBy });

export function unansweredOrdersContract(name: string, create: () => Store): void {
  describe(`UnansweredOrders contract: ${name}`, () => {
    let orders: Store;

    beforeEach(() => {
      orders = create();
    });

    it('finds an order whose answerBy has passed, leaving one still due', async () => {
      await orders.add(unanswered('order-1', '2026-11-21T11:52:00.000Z'));
      await orders.add(unanswered('order-2', '2026-11-21T11:55:00.000Z'));

      expect(await orders.pastAnswerBy(new Instant('2026-11-21T11:53:00.000Z'))).toEqual([unanswered('order-1', '2026-11-21T11:52:00.000Z')]);
    });

    it('leaves an order whose answerBy is now', async () => {
      await orders.add(unanswered('order-1', '2026-11-21T11:52:00.000Z'));

      expect(await orders.pastAnswerBy(new Instant('2026-11-21T11:52:00.000Z'))).toEqual([]);
    });

    it('no longer finds an order removed', async () => {
      await orders.add(unanswered('order-1', '2026-11-21T11:52:00.000Z'));

      await orders.remove(new OrderId('order-1'));

      expect(await orders.pastAnswerBy(new Instant('2026-11-21T11:53:00.000Z'))).toEqual([]);
    });

    it('finds a vendor’s orders awaiting an answer, leaving another vendor’s', async () => {
      await orders.add(unanswered('order-1', '2026-11-21T11:52:00.000Z'));
      await orders.add({ ...unanswered('order-2', '2026-11-21T11:55:00.000Z'), vendorId: 'v2' });

      expect(await orders.awaitingAnswerFrom(new VendorId('v1'))).toEqual([unanswered('order-1', '2026-11-21T11:52:00.000Z')]);
    });
  });
}
