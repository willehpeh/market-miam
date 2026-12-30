import type { Pool } from 'pg';
import { DomainEvent } from './domain-event';
import { EventPage } from './event-page';
import { NoEventAtPositionError } from './no-event-at-position.error';
import { EventStore } from './event-store';
import { Events } from './events';
import { StoredEvent } from './stored-event';
import { SerializedAppend } from './serialized-append';
import { PostgresUnitOfWork } from '../unit-of-work/postgres.unit-of-work';

interface EventRow {
  id: string;
  event_type: string;
  payload: Record<string, unknown>;
  metadata: Record<string, unknown> | null;
  version: number;
  stream_id: string;
  stream_position: number;
  global_position: string;
  created_at: string;
}

type PageRow = { read_to: string | null } & (EventRow | { id: null });

export class PostgresEventStore implements EventStore, Events {
  constructor(
    pool: Pool,
    private readonly unitOfWork: PostgresUnitOfWork = new PostgresUnitOfWork(pool),
  ) {}

  append(
    streamId: string,
    events: DomainEvent[],
    expectedStreamPosition: number,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    return this.unitOfWork.onOneConnection((client) =>
      new SerializedAppend(client, streamId).execute(events, expectedStreamPosition, metadata),
    );
  }

  async load(streamId: string): Promise<StoredEvent[]> {
    const { rows } = await this.unitOfWork.query<EventRow>(
      'SELECT * FROM events WHERE stream_id = $1 ORDER BY stream_position',
      [streamId],
    );
    return rows.map(toStoredEvent);
  }

  async loadFrom(globalPosition: number, limit: number): Promise<StoredEvent[]> {
    const { rows } = await this.unitOfWork.query<EventRow>(
      'SELECT * FROM events WHERE global_position > $1 ORDER BY global_position LIMIT $2',
      [globalPosition, limit],
    );
    return rows.map(toStoredEvent);
  }

  async at(position: number): Promise<StoredEvent> {
    const { rows } = await this.unitOfWork.query<EventRow>('SELECT * FROM events WHERE global_position = $1', [position]);
    if (rows.length === 0) {
      throw new NoEventAtPositionError(position);
    }
    return toStoredEvent(rows[0]);
  }

  async page(eventTypes: string[], after: number, limit: number): Promise<EventPage> {
    const { rows } = await this.unitOfWork.query<PageRow>(
      `WITH read AS (
         SELECT global_position, event_type FROM events WHERE global_position > $1 ORDER BY global_position LIMIT $2
       )
       SELECT e.*, reached.read_to
       FROM (SELECT MAX(global_position) AS read_to FROM read) reached
       LEFT JOIN read ON read.event_type = ANY($3)
       LEFT JOIN events e ON e.global_position = read.global_position
       ORDER BY e.global_position`,
      [after, limit, eventTypes],
    );
    return new EventPage(rows.flatMap((row) => (row.id === null ? [] : [toStoredEvent(row)])), Number(rows[0].read_to ?? after));
  }

  async head(): Promise<number> {
    const { rows } = await this.unitOfWork.query<{ head: string }>(
      'SELECT COALESCE(MAX(global_position), 0) AS head FROM events',
    );
    return Number(rows[0].head);
  }
}

function toStoredEvent(row: EventRow): StoredEvent {
  const event: StoredEvent = {
    id: row.id,
    type: row.event_type,
    payload: row.payload,
    version: row.version,
    streamId: row.stream_id,
    streamPosition: row.stream_position,
    globalPosition: Number(row.global_position),
    timestamp: Number(row.created_at),
  };
  if (row.metadata !== null) {
    event.metadata = row.metadata;
  }
  return event;
}
