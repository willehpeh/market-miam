import { FailedEvent } from '../../domain/failed-event';
import { FailedEvents } from '../../ports/failed-events';
import { Queryable } from './queryable';

interface FailedEventRow {
  processor: string;
  position: string;
  tries: number;
  set_aside_at: Date;
  error_type: string;
  error_code: string | null;
}

export class PostgresFailedEvents implements FailedEvents {
  constructor(private readonly db: Queryable) {}

  async add({ processor, position, tries, setAsideAt, error }: FailedEvent): Promise<void> {
    await this.db.query(
      `INSERT INTO failed_events (processor, position, tries, set_aside_at, error_type, error_code)
            VALUES ($1, $2, $3, $4, $5, $6)`,
      [processor, position, tries, setAsideAt, error.type, error.code],
    );
  }

  async remove(processor: string, position: number): Promise<void> {
    await this.db.query('DELETE FROM failed_events WHERE processor = $1 AND position = $2', [processor, position]);
  }

  async all(): Promise<FailedEvent[]> {
    const { rows } = await this.db.query<FailedEventRow>(
      `SELECT processor, position, tries, set_aside_at, error_type, error_code
         FROM failed_events
        ORDER BY set_aside_at, position, processor`,
    );
    return rows.map((row) => ({
      processor: row.processor,
      position: Number(row.position),
      tries: row.tries,
      setAsideAt: row.set_aside_at.toISOString(),
      error: { type: row.error_type, code: row.error_code ?? undefined },
    }));
  }
}
