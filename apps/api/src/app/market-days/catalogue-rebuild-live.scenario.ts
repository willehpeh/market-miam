import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PostgresHarness, startPostgres } from '@market-miam/testing';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { bootPostgresApp, eventually } from '../testing/api-postgres-app';

const BEFORE = 100;
const DURING = 300;
const REBUILDS = 5;

describe('A catalogue rebuilt while dishes keep being added, two instances polling', () => {
  let postgres: PostgresHarness;
  let rebuilding: INestApplication;
  let adding: INestApplication;

  beforeAll(async () => {
    postgres = await startPostgres();
    [rebuilding, adding] = await Promise.all([bootPostgresApp(postgres.connectionString), bootPostgresApp(postgres.connectionString)]);
  });

  afterAll(async () => {
    await Promise.all([rebuilding, adding].map((app) => app.close()));
    await postgres.stop();
  });

  const itemIds = (from: number, count: number) => Array.from({ length: count }, (_, index) => `item-${from + index}`);

  async function addInTurn(app: INestApplication, ids: string[]): Promise<void> {
    for (const itemId of ids) {
      await request(app.getHttpServer())
        .post('/catalogue')
        .set('Authorization', 'Bearer any-token')
        .send({ itemId, name: itemId, description: 'Mijoté maison', price: 1000, imageReference: `v1/vendors/acme-bakery/dishes/${itemId}`, allergens: [] })
        .expect(201);
    }
  }

  const listed = (app: INestApplication) =>
    request(app.getHttpServer())
      .get('/catalogue')
      .set('Authorization', 'Bearer any-token')
      .expect(200)
      .then((response) => (response.body.items as { itemId: string }[]).map(({ itemId }) => itemId));

  it('lists every dish once, in the order they were added, on both instances', async () => {
    await addInTurn(adding, itemIds(0, BEFORE));
    await eventually(() => listed(rebuilding), (ids) => ids.length === BEFORE);
    let stillAdding = true;
    let rebuiltWhileAdding = 0;

    await Promise.all([
      addInTurn(adding, itemIds(BEFORE, DURING)).then(() => (stillAdding = false)),
      (async () => {
        for (let rebuild = 0; rebuild < REBUILDS; rebuild++) {
          rebuiltWhileAdding += stillAdding ? 1 : 0;
          await rebuilding.get(Subscriptions).rebuild('catalogue-view');
        }
      })(),
    ]);
    console.log(`${rebuiltWhileAdding}/${REBUILDS} rebuilds started while dishes were still being added`);

    for (const app of [rebuilding, adding]) {
      expect(await eventually(() => listed(app), (ids) => ids.length === BEFORE + DURING)).toEqual(itemIds(0, BEFORE + DURING));
    }
  });
});
