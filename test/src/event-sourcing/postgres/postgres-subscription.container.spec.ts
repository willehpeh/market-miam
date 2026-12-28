import { afterAll, beforeAll, beforeEach } from 'vitest';
import {
    PostgresCheckpoint,
  PostgresCheckpoints,
  PostgresEventStore,
} from '@market-miam/event-sourcing';
import { checkpointContract } from '../checkpoint.contract';
import { checkpointsContract } from '../checkpoints.contract';
import { subscriptionContract } from '../subscription.contract';
import { answeringNoCommands, processorSubscription } from '../../processor-subscription';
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

checkpointsContract('PostgresCheckpoints', () => ({
  writer: new PostgresEventStore(pg.pool),
  checkpointNamed: (name) => new PostgresCheckpoint(pg.pool, name),
  checkpoints: new PostgresCheckpoints(pg.pool),
}));

subscriptionContract('ProcessorSubscription over Postgres', () => {
  const store = new PostgresEventStore(pg.pool);
  return {
    writer: store,
    checkpoint: new PostgresCheckpoint(pg.pool, 'sub-1'),
    subscribeWith: (handler, checkpoint) => processorSubscription(store, answeringNoCommands(handler), checkpoint),
  };
});
