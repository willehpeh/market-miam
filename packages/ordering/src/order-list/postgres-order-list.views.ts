import { LocalDate } from '@market-miam/common';
import { Queryable } from '@market-miam/event-sourcing';
import { ListedOrderLine, OrderId, OrderState, VendorMarketDay } from '../order';
import { ListedOrder, ListedOrderTimes } from './listed-order';
import { OrderListViews } from './order-list-views';
import { OrderListViewStore } from './order-list-view.store';

type ListedOrderRow = {
  order_id: string;
  number: number;
  lines: ListedOrderLine[];
  total: number;
  received_at: string;
  answer_by: string;
  accepted_at: string | null;
  cancelled_at: string | null;
  collected_at: string | null;
  state: OrderState;
  customer_name: string | null;
};

export class PostgresOrderListViews implements OrderListViews, OrderListViewStore {
  constructor(private readonly db: Queryable) {}

  async forMarketDay(day: VendorMarketDay): Promise<ListedOrder[]> {
    const { vendorId, marketId, date } = day.value();
    const { rows } = await this.db.query<ListedOrderRow>(
      `SELECT order_id, number, lines, total, received_at, answer_by, accepted_at, cancelled_at, collected_at, state, customer_name FROM order_list_views
       WHERE vendor_id = $1 AND market_id = $2 AND day = $3
       ORDER BY number`,
      [vendorId, marketId, date],
    );
    return rows.map(row => ({
      orderId: row.order_id,
      number: row.number,
      lines: row.lines,
      total: row.total,
      receivedAt: row.received_at,
      answerBy: row.answer_by,
      acceptedAt: row.accepted_at ?? undefined,
      cancelledAt: row.cancelled_at ?? undefined,
      collectedAt: row.collected_at ?? undefined,
      state: row.state,
      customerName: row.customer_name ?? undefined,
    }));
  }

  async add(day: VendorMarketDay, order: ListedOrder): Promise<void> {
    const { vendorId, marketId, date } = day.value();
    await this.db.query(
      `INSERT INTO order_list_views (vendor_id, market_id, day, order_id, number, lines, total, received_at, answer_by, state, customer_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [vendorId, marketId, date, order.orderId, order.number, JSON.stringify(order.lines), order.total, order.receivedAt, order.answerBy, order.state, order.customerName ?? null],
    );
  }

  async changeState(orderId: OrderId, state: OrderState, { acceptedAt, cancelledAt, collectedAt }: ListedOrderTimes = {}): Promise<void> {
    await this.db.query(
      `UPDATE order_list_views
       SET state = $2, accepted_at = COALESCE($3, accepted_at), cancelled_at = COALESCE($4, cancelled_at), collected_at = COALESCE($5, collected_at)
       WHERE order_id = $1`,
      [orderId.value(), state, acceptedAt ?? null, cancelledAt ?? null, collectedAt ?? null],
    );
  }

  async eraseCustomerNamesThrough(date: LocalDate): Promise<void> {
    await this.db.query('UPDATE order_list_views SET customer_name = NULL WHERE day <= $1', [date.value()]);
  }

  async clear(): Promise<void> {
    await this.db.query('DELETE FROM order_list_views');
  }
}
