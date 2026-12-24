import { afterAll, beforeAll, beforeEach } from 'vitest';
import { PostgresOperatorAlarms } from '@market-miam/ordering';
import { operatorAlarmsContract } from '../operator-alarms.contract';
import { PostgresHarness, startPostgres } from '../../event-sourcing/postgres/testcontainer';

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

operatorAlarmsContract('PostgresOperatorAlarms', () => new PostgresOperatorAlarms(pg.pool));
