import { Queryable } from '@market-miam/event-sourcing';
import { OperatorAlarm, OperatorAlarmKind } from './operator-alarm';
import { OperatorAlarms } from './operator-alarms';
import { OperatorAlarmsStore } from './operator-alarms.store';

type AlarmRow = { kind: OperatorAlarmKind; vendor_id: string; market_id: string; day: string; raised_at: Date; payment_id: string | null };

export class PostgresOperatorAlarms implements OperatorAlarms, OperatorAlarmsStore {
  constructor(private readonly db: Queryable) {}

  async add({ kind, vendorId, marketId, date, raisedAt, paymentId }: OperatorAlarm): Promise<void> {
    await this.db.query(
      'INSERT INTO operator_alarms (kind, vendor_id, market_id, day, raised_at, payment_id) VALUES ($1, $2, $3, $4, $5, $6)',
      [kind, vendorId, marketId, date, raisedAt, paymentId ?? null],
    );
  }

  async newestFirst(): Promise<OperatorAlarm[]> {
    const { rows } = await this.db.query<AlarmRow>(
      'SELECT kind, vendor_id, market_id, day, raised_at, payment_id FROM operator_alarms ORDER BY raised_at DESC',
    );
    return rows.map((row) => ({
      kind: row.kind,
      vendorId: row.vendor_id,
      marketId: row.market_id,
      date: row.day,
      raisedAt: row.raised_at.toISOString(),
      ...(row.payment_id === null ? {} : { paymentId: row.payment_id }),
    }));
  }

  async clear(): Promise<void> {
    await this.db.query('DELETE FROM operator_alarms');
  }
}
