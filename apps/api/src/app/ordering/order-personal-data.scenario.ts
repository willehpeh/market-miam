import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Clock } from '@market-miam/common';
import { EventStore } from '@market-miam/event-sourcing';
import { OrderPlaced } from '@market-miam/ordering';
import { PostgresHarness, startPostgres } from '@market-miam/testing';
import { bootProductionApp } from '../testing/api-production-app';
import { FakeAuth0 } from '../testing/fake-auth0';
import { FakeStripe } from '../testing/fake-stripe';

describe("An order's personal data, as production stores it", () => {
  let postgres: PostgresHarness;
  let auth0: FakeAuth0;
  let stripe: FakeStripe;
  let app: INestApplication;

  beforeAll(async () => {
    postgres = await startPostgres();
    auth0 = new FakeAuth0();
    stripe = new FakeStripe();
    app = await bootProductionApp(postgres.connectionString, await auth0.start(), await stripe.start());
  });

  afterAll(async () => {
    await app?.close();
    await auth0?.stop();
    await stripe?.stop();
    await postgres?.stop();
  });

  it("keeps the customer's email encrypted in the events table, and reads it back", async () => {
    const date = app.get(Clock).todayInParis().value();
    const stream = ['ordering-order-book', 'vendor-pd', 'market-pd', date].join('/');
    const placed: OrderPlaced = {
      type: 'OrderPlaced',
      payload: {
        vendorId: 'vendor-pd',
        marketId: 'market-pd',
        date,
        orderId: 'order-pd',
        number: 1,
        lines: [{ dishId: 'dish-pd', name: 'Dish', quantity: 1, unitPrice: 1250 }],
        paymentId: 'pi_pd',
        accountId: 'acct_pd',
        acceptedTermsOfSale: '9a1f3c5e7b2d4f6a8c0e1b3d5f7a9c2e4b6d8f0a1c3e5b7d9f2a4c6e8b0d1f3a',
        customerEmail: 'marie@example.test',
        placedAt: new Date().toISOString(),
      },
      version: 1,
    };

    await app.get(EventStore).append(stream, [placed], 0, { vendorId: 'vendor-pd' });

    const { rows } = await postgres.pool.query<{ email: string }>(
      "SELECT payload->>'customerEmail' AS email FROM events WHERE stream_id = $1",
      [stream],
    );
    expect(rows[0].email).toMatch(/^enc:v2:/);
    expect((await app.get(EventStore).load(stream))[0].payload['customerEmail']).toBe('marie@example.test');
  });
});
