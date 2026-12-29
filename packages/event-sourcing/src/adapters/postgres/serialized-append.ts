import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { DomainEvent } from '../../domain/domain-event';
import { ConcurrencyError } from '../../domain/concurrency.error';

// ponytail: one global advisory lock serialises appends so global_position commits
// in order — monotonic commit order, which is all the single-bigint cursor needs
// (ADR 0028; rollbacks still burn identity values, so positions are not gap-free).
const APPEND_LOCK_KEY = 4_827_193;

// The append protocol — lock, concurrency check, one multi-row INSERT — runnable on
// any client inside any open transaction. Transaction lifecycle belongs to the
// caller: PostgresEventStore runs this through PostgresUnitOfWork.onOneConnection,
// which joins an ambient transaction or owns a fresh one, so the lock
// (pg_advisory_xact_lock) scopes to whichever transaction this lands in.
export class SerializedAppend {

  constructor(private readonly client: PoolClient,
              private readonly streamId: string) {
  }

  async execute(
    events: DomainEvent[],
    expectedStreamPosition: number,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await this.client.query('SELECT pg_advisory_xact_lock($1)', [APPEND_LOCK_KEY]);
    const lastStreamPosition = await this.checkedStreamPosition(expectedStreamPosition);
    if (events.length === 0) {
      return;
    }
    // Single statement: all-or-nothing, one round-trip under the advisory lock, and no
    // per-event promise to lose. ORDER BY ord pins global_position assignment to batch order.
    // created_at comes from the database, not the appending process: it is read back only
    // to be subtracted from a *consumer's* clock (processing.lag_ms), which the Subscription
    // lag trigger alerts on — sourced app-side, that measurement absorbs the skew between
    // two machines. clock_timestamp(), not now(): now() is transaction-start time, and under
    // the advisory lock a transaction can begin well before it reaches this insert. The
    // column stays ms-epoch bigint, so rows written before this change read back unchanged.
    await this.client.query(
      `INSERT INTO events
             (id, stream_id, stream_position, event_type, payload, metadata, version, created_at)
       SELECT e.id, $6, e.stream_position, e.event_type, e.payload, $7::jsonb, e.version,
              (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint
         FROM unnest($1::uuid[], $2::integer[], $3::text[], $4::jsonb[], $5::integer[])
              WITH ORDINALITY AS e(id, stream_position, event_type, payload, version, ord)
        ORDER BY e.ord`,
      [
        events.map(() => randomUUID()),
        events.map((_, index) => lastStreamPosition + index + 1),
        events.map((event) => event.type),
        events.map((event) => JSON.stringify(event.payload)),
        events.map((event) => event.version),
        this.streamId,
        metadata ? JSON.stringify(metadata) : null,
      ],
    );
  }

  private async checkedStreamPosition(expectedStreamPosition: number): Promise<number> {
    const { rows } = await this.client.query<{ len: number }>(
      'SELECT count(*)::int AS len FROM events WHERE stream_id = $1',
      [this.streamId]
    );
    if (rows[0].len !== expectedStreamPosition) {
      throw new ConcurrencyError(expectedStreamPosition, rows[0].len);
    }
    return rows[0].len;
  }
}
