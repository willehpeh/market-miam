import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { PostgresHarness, startPostgres } from '@market-miam/testing';
import { Clock, Url } from '@market-miam/common';
import { bootProductionApp } from './testing/api-production-app';
import { eventually } from './testing/api-postgres-app';
import { FakeAuth0 } from './testing/fake-auth0';
import { FakeClock } from './testing/fake-clock';
import { FAKE_STRIPE_KEY, FakeStripe } from './testing/fake-stripe';
import { StripeCustomer } from './testing/stripe-customer';
import { StripeDelivery } from './testing/stripe-delivery';
import { PAYMENTS_EVENT_DESTINATION } from './testing/stripe-events';
import { SweepsByHand } from './testing/sweeps-by-hand';
import { VendorTakingOrders } from './testing/vendor-taking-orders';
import { Visitor } from './testing/visitor';

const SATURDAY = '2026-12-19';

const bourgLaReine = { id: 'market-2', name: 'Marché de Bourg-la-Reine', codePostal: '92340', town: 'Bourg-la-Reine' };

const rose = {
  email: 'rose@example.com',
  subdomain: 'chez-rose',
  name: 'Chez Rose',
  schedule: { scheduleId: 'saturdays', startDate: SATURDAY, market: bourgLaReine, days: [{ day: 'SAT', startTime: '08:00', endTime: '13:30' }], frequency: { weeks: 1 } },
  dishes: [{ itemId: 'gratin', name: 'Gratin dauphinois', description: 'À la crème', price: 900, allergens: ['milk'] }],
};

type ListedOrder = { orderId: string; customerName: string; state: string };

describe('A day its vendor closed by hand', () => {
  let postgres: PostgresHarness;
  let auth0: FakeAuth0;
  let stripe: FakeStripe;
  let stripeUrl: string;
  let app: INestApplication;
  let clock: FakeClock;
  const sweeps = new SweepsByHand();
  let vendor: VendorTakingOrders;
  const orderIds = new Map<string, string>();
  const paymentIds = new Map<string, string>();
  let code: string;

  const listed = async () => (await vendor.api.todaysOrders(bourgLaReine.id)).body as ListedOrder[];
  const statesOf = (orders: ListedOrder[]) => Object.fromEntries(orders.map(({ customerName, state }) => [customerName, state]));

  beforeAll(async () => {
    postgres = await startPostgres();
    auth0 = new FakeAuth0();
    stripe = new FakeStripe();
    stripeUrl = await stripe.start();
    stripe.holdsEventDestination(PAYMENTS_EVENT_DESTINATION);
    clock = new FakeClock(`${SATURDAY}T08:30:00.000Z`);
    app = await bootProductionApp({ connectionString: postgres.connectionString, auth0Issuer: await auth0.start(), stripeUrl, clock, sweeps });
    stripe.notifies(new StripeDelivery(`${await app.getUrl()}/`, app.get(Clock)));
    vendor = await VendorTakingOrders.onboard(app, stripe, rose);
    await vendor.api.setMenu(bourgLaReine.id, SATURDAY, ['gratin']).expect(200);
  });

  afterAll(async () => {
    await app?.close();
    await auth0?.stop();
    await stripe?.stop();
    await postgres?.stop();
  });

  it('takes two orders, one paid and the other awaiting an answer', async () => {
    for (const [name, address] of [['Léa', '203.0.113.1'], ['Hugo', '203.0.113.2']]) {
      const checkout = await Visitor.at(app, address)
        .startCheckout(vendor.subdomain, { marketId: bourgLaReine.id, basket: [{ dishId: 'gratin', quantity: 1 }], customerName: name })
        .expect(200);
      const checkoutId = await new StripeCustomer(stripeUrl, FAKE_STRIPE_KEY, vendor.accountId, `${name.toLowerCase()}@example.test`).pays(new Url(checkout.body.url));
      paymentIds.set(name, `pi_fake_${checkoutId.value()}`);
      const orders = await eventually(listed, (all) => all.some(({ customerName }) => customerName === name));
      orderIds.set(name, orders.find(({ customerName }) => customerName === name)?.orderId ?? '');
    }

    await vendor.api.acceptOrder(bourgLaReine.id, orderIds.get('Léa') ?? '').expect(204);

    expect(statesOf(await eventually(listed, (orders) => statesOf(orders)['Léa'] === 'paid'))).toEqual({ Léa: 'paid', Hugo: 'awaiting-answer' });
    code = (await Visitor.at(app, '203.0.113.1').order(vendor.subdomain, bourgLaReine.id, SATURDAY, orderIds.get('Léa') ?? '').expect(200)).body.code;
    expect(code).toMatch(/^\d{6}$/);
  });

  it('refuses the order awaiting an answer when the vendor closes the day, releasing its hold, and checkout refuses the day as closed', async () => {
    clock.moveTo(`${SATURDAY}T08:35:00.000Z`);

    await vendor.api.closeDay(bourgLaReine.id, SATURDAY).expect(200);

    expect(statesOf(await eventually(listed, (orders) => statesOf(orders)['Hugo'] === 'refused-by-closing'))).toEqual({ Léa: 'paid', Hugo: 'refused-by-closing' });
    expect(await eventually(async () => stripe.releasedHoldsOn(vendor.accountId), (holds) => holds.length === 1)).toEqual([paymentIds.get('Hugo')]);
    const refusal = await eventually(
      async () => Visitor.at(app, '203.0.113.3').startCheckout(vendor.subdomain, { marketId: bourgLaReine.id, basket: [{ dishId: 'gratin', quantity: 1 }], customerName: 'Nina' }),
      (response) => response.status === 409,
    );
    expect(refusal.body).toEqual({ refused: 'closed' });
  });

  it('forfeits the paid order nobody collected at the day’s end, refunding its payment', async () => {
    clock.moveTo(`${SATURDAY}T12:35:00.000Z`);

    sweeps.endUncollectedOrders();

    expect(statesOf(await eventually(listed, (orders) => statesOf(orders)['Léa'] === 'forfeited'))).toEqual({ Léa: 'forfeited', Hugo: 'refused-by-closing' });
    const refund = await eventually(
      async () => stripe.refundsOn(vendor.accountId),
      (refunds) => refunds.length === 1,
    );
    expect(refund).toEqual([paymentIds.get('Léa')]);
  });

  it('answers the forfeited order’s code typed at the stall as forfeited, collecting nothing', async () => {
    const entry = await vendor.api.enterCode(bourgLaReine.id, code).expect(200);

    expect(entry.body).toEqual({ outcome: 'forfeited', order: expect.objectContaining({ lines: [{ name: 'Gratin dauphinois', quantity: 1 }] }) });
    expect(statesOf(await listed())).toEqual({ Léa: 'forfeited', Hugo: 'refused-by-closing' });
  });
});
