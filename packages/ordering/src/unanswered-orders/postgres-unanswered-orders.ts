import { OrderId } from '../order';
import { Instant } from '@market-miam/common';
import { Queryable } from '@market-miam/event-sourcing';
import { VendorId } from '@market-miam/shared-kernel';
import { UnansweredOrder } from './unanswered-order';
import { UnansweredOrders } from './unanswered-orders';
import { UnansweredOrdersStore } from './unanswered-orders.store';

type UnansweredOrderRow = { order_id: string; vendor_id: string; market_id: string; day: string; answer_by: string };

export class PostgresUnansweredOrders implements UnansweredOrders, UnansweredOrdersStore {
  constructor(private readonly db: Queryable) {}

  async add({ vendorId, marketId, date, orderId, answerBy }: UnansweredOrder): Promise<void> {
    await this.db.query(
      'INSERT INTO unanswered_orders (order_id, vendor_id, market_id, day, answer_by) VALUES ($1, $2, $3, $4, $5)',
      [orderId, vendorId, marketId, date, answerBy],
    );
  }

  async remove(orderId: OrderId): Promise<void> {
    await this.db.query('DELETE FROM unanswered_orders WHERE order_id = $1', [orderId.value()]);
  }

  async pastAnswerBy(now: Instant): Promise<UnansweredOrder[]> {
    const { rows } = await this.db.query<UnansweredOrderRow>(
      'SELECT order_id, vendor_id, market_id, day, answer_by FROM unanswered_orders WHERE answer_by < $1 ORDER BY answer_by, order_id',
      [now.value()],
    );
    return rows.map(row => ({ vendorId: row.vendor_id, marketId: row.market_id, date: row.day, orderId: row.order_id, answerBy: row.answer_by }));
  }

  async awaitingAnswerFrom(vendorId: VendorId): Promise<UnansweredOrder[]> {
    const { rows } = await this.db.query<UnansweredOrderRow>(
      'SELECT order_id, vendor_id, market_id, day, answer_by FROM unanswered_orders WHERE vendor_id = $1 ORDER BY answer_by, order_id',
      [vendorId.value()],
    );
    return rows.map(row => ({ vendorId: row.vendor_id, marketId: row.market_id, date: row.day, orderId: row.order_id, answerBy: row.answer_by }));
  }

  async clear(): Promise<void> {
    await this.db.query('DELETE FROM unanswered_orders');
  }
}
