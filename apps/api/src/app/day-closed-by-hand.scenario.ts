import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { EventStore } from '@market-miam/event-sourcing';
import { eventually } from './testing/api-postgres-app';
import { FakeClock } from './testing/fake-clock';
import { FakeStripe } from './testing/fake-stripe';
import { Production } from './testing/production';
import { Shopper } from './testing/shopper';
import { SweepTime } from './testing/sweep-time';
import { ListedOrder, VendorTakingOrders } from './testing/vendor-taking-orders';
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

describe('A day its vendor closed by hand', () => {
  let production: Production;
  let stripe: FakeStripe;
  let app: INestApplication;
  let clock: FakeClock;
  const sweepTime = new SweepTime();
  let vendor: VendorTakingOrders;
  let lea: Shopper;
  let hugo: Shopper;
  let nina: Shopper;
  const paymentIds = new Map<string, string>();
  let code: string;

  const listed = () => vendor.todaysOrders(bourgLaReine.id);
  const holdsTheBookRecordsReleased = async () =>
    (await app.get(EventStore).load(`ordering-order-book/${vendor.id}/${bourgLaReine.id}/${SATURDAY}`)).filter(({ type }) => type === 'HoldReleased').map(({ payload }) => payload['paymentId']);
  const statesOf = (orders: ListedOrder[]) => Object.fromEntries(orders.map(({ customerName, state }) => [customerName, state]));

  beforeAll(async () => {
    clock = new FakeClock(`${SATURDAY}T08:30:00.000Z`);
    production = await Production.boot({ clock, sweepTime });
    ({ app, stripe } = production);
    lea = new Shopper(production, 'Léa', 'lea@example.test', '203.0.113.1');
    hugo = new Shopper(production, 'Hugo', 'hugo@example.test', '203.0.113.2');
    nina = new Shopper(production, 'Nina', 'nina@example.test', '203.0.113.4');
    vendor = await VendorTakingOrders.onboard(app, stripe, rose);
    await vendor.api.setMenu(bourgLaReine.id, SATURDAY, ['gratin']).expect(200);
  });

  afterAll(async () => {
    await production?.stop();
  });

  it('takes two orders, one paid and the other awaiting an answer', async () => {
    for (const shopper of [lea, hugo]) {
      const checkoutId = await shopper.checksOut(vendor, bourgLaReine.id, [{ dishId: 'gratin', quantity: 1 }]);
      paymentIds.set(shopper.name, `pi_fake_${checkoutId.value()}`);
      await eventually(listed, (orders) => orders.some(({ customerName }) => customerName === shopper.name));
    }

    await vendor.api.acceptOrder(bourgLaReine.id, await vendor.orderIdOf(bourgLaReine.id, 'Léa')).expect(204);

    expect(statesOf(await eventually(listed, (orders) => statesOf(orders)['Léa'] === 'paid'))).toEqual({ Léa: 'paid', Hugo: 'awaiting-answer' });
    code = await lea.codeFrom(vendor, bourgLaReine.id, SATURDAY, await vendor.orderIdOf(bourgLaReine.id, 'Léa'));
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

  it('takes an order again once the vendor reopens the day, and refuses it when she closes the day again', async () => {
    clock.moveTo(`${SATURDAY}T08:40:00.000Z`);
    await vendor.api.reopenDay(bourgLaReine.id, SATURDAY).expect(200);
    await eventually(async () => (await vendor.api.marketDay(bourgLaReine.id, SATURDAY)).body, (day) => day.closed === false);
    paymentIds.set('Nina', `pi_fake_${(await nina.checksOut(vendor, bourgLaReine.id, [{ dishId: 'gratin', quantity: 1 }])).value()}`);
    expect(statesOf(await eventually(listed, (orders) => orders.length === 3))).toEqual({ Léa: 'paid', Hugo: 'refused-by-closing', Nina: 'awaiting-answer' });

    clock.moveTo(`${SATURDAY}T08:45:00.000Z`);
    await vendor.api.closeDay(bourgLaReine.id, SATURDAY).expect(200);

    expect(statesOf(await eventually(listed, (orders) => statesOf(orders)['Nina'] === 'refused-by-closing'))).toEqual({ Léa: 'paid', Hugo: 'refused-by-closing', Nina: 'refused-by-closing' });
    expect(await eventually(async () => stripe.releasedHoldsOn(vendor.accountId), (holds) => holds.length === 2)).toEqual([paymentIds.get('Hugo'), paymentIds.get('Nina')]);
    expect(await eventually(holdsTheBookRecordsReleased, (holds) => holds.length === 2)).toEqual([paymentIds.get('Hugo'), paymentIds.get('Nina')]);
  });

  it('forfeits the paid order nobody collected at the day’s end, refunding its payment', async () => {
    clock.moveTo(`${SATURDAY}T12:35:00.000Z`);

    sweepTime.aMinutePasses();

    expect(statesOf(await eventually(listed, (orders) => statesOf(orders)['Léa'] === 'forfeited'))).toEqual({ Léa: 'forfeited', Hugo: 'refused-by-closing', Nina: 'refused-by-closing' });
    const refund = await eventually(
      async () => stripe.refundsOn(vendor.accountId),
      (refunds) => refunds.length === 1,
    );
    expect(refund).toEqual([paymentIds.get('Léa')]);
  });

  it('emails Léa, under the stall’s name, once the forfeited order’s refund goes through, that the order was refunded', async () => {
    const sent = await eventually(
      async () => production.brevo.sent().filter(({ tags }) => tags?.includes('order-refunded')).map(({ to: [{ email }], sender }) => [email, sender.name]),
      (emails) => emails.length === 1,
    );

    expect(sent).toEqual([['lea@example.test', rose.name]]);
  });

  it('answers the forfeited order’s code typed at the stall as forfeited, collecting nothing', async () => {
    const entry = await vendor.api.enterCode(bourgLaReine.id, code).expect(200);

    expect(entry.body).toEqual({ outcome: 'forfeited', order: expect.objectContaining({ lines: [{ name: 'Gratin dauphinois', quantity: 1, dishId: 'gratin' }] }) });
    expect(statesOf(await listed())).toEqual({ Léa: 'forfeited', Hugo: 'refused-by-closing', Nina: 'refused-by-closing' });
  });
});
