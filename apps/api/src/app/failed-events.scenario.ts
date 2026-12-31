import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { eventually } from './testing/api-postgres-app';
import { FakeClock } from './testing/fake-clock';
import { FakeStripe } from './testing/fake-stripe';
import { OperatorApi } from './testing/operator-api';
import { Production } from './testing/production';
import { Shopper } from './testing/shopper';
import { SweepTime } from './testing/sweep-time';
import { ListedOrder, VendorTakingOrders } from './testing/vendor-taking-orders';

const SATURDAY = '2026-12-26';
const A_MINUTE_OF_TRIES_AND_MORE = 120_000;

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

describe('One vendor’s failing event at a market', () => {
  let production: Production;
  let app: INestApplication;
  let stripe: FakeStripe;
  let ops: OperatorApi;
  let roses: VendorTakingOrders;
  let odiles: VendorTakingOrders;
  let rosesOrder: string;
  let odilesOrder: string;

  const stateOf = (orders: ListedOrder[], orderId: string) => orders.find((order) => order.orderId === orderId)?.state;
  const listedAs = async (vendor: VendorTakingOrders, orderId: string, state: string, withinMs?: number) =>
    stateOf(await eventually(() => vendor.todaysOrders(antony.id), (orders) => stateOf(orders, orderId) === state, withinMs), orderId);
  const health = () => request(app.getHttpServer()).get('/health');
  const setAside = async () => (await ops.eventsSetAside().expect(200)).body as { processor: string; position: number }[];

  async function orderPlacedAt(vendor: VendorTakingOrders, name: string, dishId: string): Promise<string> {
    const shopper = new Shopper(production, name, `${name.toLowerCase()}@example.test`, '203.0.113.1');
    await shopper.checksOut(vendor, antony.id, [{ dishId, quantity: 1 }]);
    await eventually(() => vendor.todaysOrders(antony.id), (orders) => orders.some(({ customerName }) => customerName === name));
    return vendor.orderIdOf(antony.id, name);
  }

  beforeAll(async () => {
    production = await Production.boot({ clock: new FakeClock(`${SATURDAY}T07:30:00.000Z`), sweepTime: new SweepTime() });
    ({ app, stripe } = production);
    ops = new OperatorApi(app);
    roses = await VendorTakingOrders.onboard(app, stripe, rose);
    odiles = await VendorTakingOrders.onboard(app, stripe, odile);
    await roses.api.setMenu(antony.id, SATURDAY, ['quiche']).expect(200);
    await odiles.api.setMenu(antony.id, SATURDAY, ['far']).expect(200);
  });

  afterAll(async () => {
    await production?.stop();
  });

  it('takes an order at each of two stalls', async () => {
    rosesOrder = await orderPlacedAt(roses, 'Léa', 'quiche');
    odilesOrder = await orderPlacedAt(odiles, 'Hugo', 'far');
  });

  it('pays the order Odile accepts, though the capture of Rose’s, accepted first, fails: Stripe no longer gives the platform access to her account', async () => {
    stripe.loseAccessTo(roses.accountId);

    await roses.api.acceptOrder(antony.id, rosesOrder).expect(204);
    await odiles.api.acceptOrder(antony.id, odilesOrder).expect(204);

    expect(await listedAs(odiles, odilesOrder, 'paid', A_MINUTE_OF_TRIES_AND_MORE)).toBe('paid');
    expect(await listedAs(roses, rosesOrder, 'accepted')).toBe('accepted');
  });

  it('sets Rose’s capture aside for the operator, with Stripe’s refusal, and turns the health check to 503', async () => {
    expect(await setAside()).toMatchObject([
      { processor: 'captures-payments', tries: 7, error: { type: 'CaptureRefusedError', code: 'account_invalid' }, eventType: 'OrderAccepted', vendorId: roses.id },
    ]);
    expect((await health().expect(503)).body).toMatchObject({ status: 'events-set-aside' });
  });

  it('pays Rose’s order once access is back and the operator runs the capture again, the list empty and the health check ok', async () => {
    const [{ processor, position }] = await setAside();
    stripe.regainAccessTo(roses.accountId);

    await ops.runAgain(processor, position).expect(200, { outcome: 'handled' });

    expect(await listedAs(roses, rosesOrder, 'paid')).toBe('paid');
    expect(await setAside()).toEqual([]);
    expect((await health().expect(200)).body).toMatchObject({ status: 'ok' });
  });

  it('sets aside the notice that Rose’s account is closed at Stripe, under the name that says so', async () => {
    stripe.closeAccount(roses.accountId);

    expect(await eventually(setAside, (events) => events.length === 1, A_MINUTE_OF_TRIES_AND_MORE)).toMatchObject([
      { processor: 'checks-payment-accounts', tries: 7, error: { type: 'AccountClosedAtStripeError' }, eventType: 'PaymentAccountUpdateDetected' },
    ]);
  });
});
