import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { CatalogueViewProjection } from '@market-miam/market-days';
import { PostgresHarness, startPostgres } from '@market-miam/testing';
import { CHECKPOINT_FACTORY, CheckpointFactory } from '../event-sourcing/subscriptions';
import { bootPostgresApp, eventually } from '../testing/api-postgres-app';

const WITHIN_THE_NEXT_TICK = 75_000;

describe('A catalogue left half rebuilt by an instance that stopped', () => {
  let postgres: PostgresHarness;
  let app: INestApplication;

  beforeAll(async () => {
    postgres = await startPostgres();
    app = await bootPostgresApp(postgres.connectionString);
  });

  afterAll(async () => {
    await app.close();
    await postgres.stop();
  });

  const listed = () =>
    request(app.getHttpServer())
      .get('/catalogue')
      .set('Authorization', 'Bearer any-token')
      .expect(200)
      .then((response) => (response.body.items as { itemId: string }[]).map(({ itemId }) => itemId));

  it('lists its dishes again within a minute, with no new event recorded', async () => {
    await request(app.getHttpServer())
      .post('/catalogue')
      .set('Authorization', 'Bearer any-token')
      .send({ itemId: 'item-0', name: 'Blanquette', description: 'Mijoté maison', price: 1000, imageReference: 'v1/vendors/acme-bakery/dishes/item-0', allergens: [] })
      .expect(201);
    await eventually(listed, (ids) => ids.length === 1);

    await app.get(CatalogueViewProjection).reset();
    await app.get<CheckpointFactory>(CHECKPOINT_FACTORY)('catalogue-view').reset();

    expect(await eventually(listed, (ids) => ids.length === 1, WITHIN_THE_NEXT_TICK)).toEqual(['item-0']);
  });
});
