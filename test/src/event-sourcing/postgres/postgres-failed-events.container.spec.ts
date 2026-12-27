import { afterAll, beforeAll, beforeEach } from 'vitest';
import { PostgresFailedEvents } from '@market-miam/event-sourcing';
import { failedEventsContract } from '../failed-events.contract';
import { PostgresHarness, startPostgres } from './testcontainer';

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
