import { afterAll, beforeAll, beforeEach } from 'vitest';
import {
  PollingSubscription,
  PostgresCheckpoint,
  PostgresEventStore,
} from '@market-miam/event-sourcing';
import { checkpointContract } from '../checkpoint.contract';
import { subscriptionContract } from '../subscription.contract';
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

checkpointContract('PostgresCheckpoint', (name) => new PostgresCheckpoint(pg.pool, name));

subscriptionContract('PollingSubscription over Postgres', () => {
  const store = new PostgresEventStore(pg.pool);
  return {
    writer: store,
    checkpoint: new PostgresCheckpoint(pg.pool, 'sub-1'),
    subscribeWith: (handler, checkpoint) => new PollingSubscription(store, handler, checkpoint),
  };
});
