import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { UnansweredOrdersStore } from '@market-miam/ordering';
import { eventually } from './testing/api-postgres-app';
import { FakeClock } from './testing/fake-clock';
import { Production } from './testing/production';
import { Shopper } from './testing/shopper';
import { SweepsByHand } from './testing/sweeps-by-hand';
import { VendorTakingOrders } from './testing/vendor-taking-orders';

const SATURDAY = '2026-12-26';
const ORDER_NO_BOOK_RECORDED = 'order-no-book-recorded';

const antony = { id: 'market-3', name: 'Marché d’Antony', codePostal: '92160', town: 'Antony' };

const saturdaysAtAntony = (scheduleId: string) => ({
  scheduleId,
  startDate: SATURDAY,
  market: antony,
  days: [{ day: 'SAT', startTime: '08:00', endTime: '13:00' }],
  frequency: { weeks: 1 },
});

const rose = {
  email: 'rose@example.com',
  subdomain: 'chez-rose',
  name: 'Chez Rose',
  schedule: saturdaysAtAntony('roses-saturdays'),
  dishes: [{ itemId: 'quiche', name: 'Quiche lorraine', description: 'Au lard fumé', price: 900, allergens: ['gluten', 'eggs', 'milk'] }],
};

const odile = {
  email: 'odile@example.com',
  subdomain: 'chez-odile',
  name: 'Chez Odile',
  schedule: saturdaysAtAntony('odiles-saturdays'),
  dishes: [{ itemId: 'far', name: 'Far breton', description: 'Aux pruneaux', price: 400, allergens: ['gluten', 'eggs', 'milk'] }],
};

type SweepOnTheHealthRoute = { name: string; state: string; failedPassesInARow: number; leftUndone: number };

describe('An order the expiries’ sweep cannot expire', () => {
  let production: Production;
  let app: INestApplication;
  let clock: FakeClock;
  let sweeps: SweepsByHand;
  let roses: VendorTakingOrders;
  let odiles: VendorTakingOrders;

  const health = () => request(app.getHttpServer()).get('/health');
  const expiries = async (): Promise<SweepOnTheHealthRoute> =>
    (await health()).body.sweeps.find(({ name }: SweepOnTheHealthRoute) => name === 'UnansweredOrdersSweep');
  const passesFailedInARow = (count: number) => eventually(expiries, ({ failedPassesInARow }) => failedPassesInARow === count);

  beforeAll(async () => {
    clock = new FakeClock(`${SATURDAY}T07:30:00.000Z`);
    sweeps = new SweepsByHand();
    production = await Production.boot({ clock, sweeps });
    ({ app } = production);
    roses = await VendorTakingOrders.onboard(app, production.stripe, rose);
    odiles = await VendorTakingOrders.onboard(app, production.stripe, odile);
    await odiles.api.setMenu(antony.id, SATURDAY, ['far']).expect(200);
  });

  afterAll(async () => {
    await production?.stop();
  });

  it('takes Hugo’s order at Odile’s, while the list of unanswered orders holds one at Rose’s that her book never recorded, due first', async () => {
    await new Shopper(production, 'Hugo', 'hugo@example.test', '203.0.113.1').checksOut(odiles, antony.id, [{ dishId: 'far', quantity: 1 }]);
    await eventually(() => odiles.todaysOrders(antony.id), (orders) => orders.length === 1);
    await app.get(UnansweredOrdersStore).add({
      vendorId: roses.id, marketId: antony.id, date: SATURDAY, orderId: ORDER_NO_BOOK_RECORDED, answerBy: `${SATURDAY}T07:31:00.000Z`,
    });
  });

  it('expires Hugo’s order fifteen minutes later, though the one listed ahead of it fails to expire, the health check still ok', async () => {
    clock.moveTo(`${SATURDAY}T07:46:00.000Z`);

    sweeps.expireUnansweredOrders();

    const orders = await eventually(() => odiles.todaysOrders(antony.id), ([order]) => order.state === 'expired');
    expect(orders).toMatchObject([{ customerName: 'Hugo', state: 'expired' }]);
    expect(await passesFailedInARow(1)).toMatchObject({ state: 'well', leftUndone: 1 });
    await health().expect(200);
  });

  it('turns the health check to 503 once the same order has failed to expire five passes in a row', async () => {
    for (const pass of [2, 3, 4, 5]) {
      sweeps.expireUnansweredOrders();
      await passesFailedInARow(pass);
    }

    const { body } = await health().expect(503);
    expect(body.status).toBe('sweep-failing');
    expect(await expiries()).toMatchObject({ state: 'failing', failedPassesInARow: 5, leftUndone: 1 });
  });

  it('answers ok again on the first pass after the list no longer holds that order', async () => {
    await app.get(UnansweredOrdersStore).remove(ORDER_NO_BOOK_RECORDED);

    sweeps.expireUnansweredOrders();

    expect(await passesFailedInARow(0)).toMatchObject({ state: 'well', leftUndone: 0 });
    await health().expect(200);
  });
});
