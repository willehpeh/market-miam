import { afterAll, beforeAll, beforeEach } from 'vitest';
import { FailedEvent } from '@market-miam/event-sourcing';
import { failedEventsContract } from '../failed-events.contract';
import { PostgresHarness, startPostgres } from './testcontainer';

class PostgresFailedEvents {
  constructor(private readonly db: PostgresHarness['pool']) {}

  add(entry: FailedEvent): Promise<void> {
    return Promise.resolve(void [this.db, entry]);
  }

  all(): Promise<FailedEvent[]> {
    return Promise.resolve([]);
  }
}

let pg: PostgresHarness;

beforeAll(async () => {
  pg = await startPostgres();
});

afterAll(async () => {
  await pg?.stop();
});

beforeEach(async () => {
  await pg.reset();
});

failedEventsContract('PostgresFailedEvents', () => new PostgresFailedEvents(pg.pool));
