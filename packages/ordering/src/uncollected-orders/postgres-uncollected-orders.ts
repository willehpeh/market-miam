import { Queryable } from '@market-miam/event-sourcing';
import { VendorMarketDaySnapshot, OrderId } from '../order';
import { UncollectedOrder } from './uncollected-order';
import { UncollectedOrders } from './uncollected-orders';
import { UncollectedOrdersStore } from './uncollected-orders.store';

type DayRow = { vendor_id: string; market_id: string; day: string };

export class PostgresUncollectedOrders implements UncollectedOrders, UncollectedOrdersStore {
  constructor(private readonly db: Queryable) {}

  async add({ vendorId, marketId, date, orderId }: UncollectedOrder): Promise<void> {
    await this.db.query(
      'INSERT INTO uncollected_orders (order_id, vendor_id, market_id, day) VALUES ($1, $2, $3, $4)',
      [orderId, vendorId, marketId, date],
    );
  }

  async remove(orderId: OrderId): Promise<void> {
    await this.db.query('DELETE FROM uncollected_orders WHERE order_id = $1', [orderId.value()]);
  }

  async days(): Promise<VendorMarketDaySnapshot[]> {
    const { rows } = await this.db.query<DayRow>(
      'SELECT DISTINCT vendor_id, market_id, day FROM uncollected_orders ORDER BY day, vendor_id, market_id',
    );
    return rows.map(row => ({ vendorId: row.vendor_id, marketId: row.market_id, date: row.day }));
  }

  async clear(): Promise<void> {
    await this.db.query('DELETE FROM uncollected_orders');
  }
}
