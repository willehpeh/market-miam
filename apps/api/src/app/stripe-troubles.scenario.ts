import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { EventStore } from '@market-miam/event-sourcing';
import { eventually } from './testing/api-postgres-app';
import { FakeClock } from './testing/fake-clock';
import { FAKE_STRIPE_KEY, FakeStripe } from './testing/fake-stripe';
import { Production } from './testing/production';
import { Shopper } from './testing/shopper';
import { StripeDashboard } from './testing/stripe-dashboard';
import { SweepTime } from './testing/sweep-time';
import { ListedOrder, VendorTakingOrders } from './testing/vendor-taking-orders';
import { Visitor } from './testing/visitor';

const THURSDAY = '2026-12-24';

const antony = { id: 'market-3', name: 'Marché d’Antony', codePostal: '92160', town: 'Antony' };

const odile = {
  email: 'odile@example.com',
  subdomain: 'chez-odile',
  name: 'Chez Odile',
  schedule: { scheduleId: 'thursdays', startDate: THURSDAY, market: antony, days: [{ day: 'THU', startTime: '08:00', endTime: '13:00' }], frequency: { weeks: 1 } },
  dishes: [
    { itemId: 'blanquette', name: 'Blanquette de veau', description: 'À l’ancienne', price: 1200, allergens: ['milk'] },
    { itemId: 'far', name: 'Far breton', description: 'Aux pruneaux', price: 400, allergens: ['gluten', 'eggs', 'milk'] },
  ],
};

const customers = {
  Léa: { email: 'lea@example.test', address: '203.0.113.1', basket: [{ dishId: 'blanquette', quantity: 1 }] },
  Hugo: { email: 'hugo@example.test', address: '203.0.113.2', basket: [{ dishId: 'blanquette', quantity: 2 }] },
  Inès: { email: 'ines@example.test', address: '203.0.113.3', basket: [{ dishId: 'far', quantity: 1 }] },
  Tom: { email: 'tom@example.test', address: '203.0.113.4', basket: [{ dishId: 'far', quantity: 2 }] },
  Sami: { email: 'sami@example.test', address: '203.0.113.5', basket: [{ dishId: 'blanquette', quantity: 1 }] },
  Zoé: { email: 'zoe@example.test', address: '203.0.113.6', basket: [{ dishId: 'far', quantity: 3 }] },
  Nina: { email: 'nina@example.test', address: '203.0.113.7', basket: [{ dishId: 'blanquette', quantity: 1 }] },
  Max: { email: 'max@example.test', address: '203.0.113.8', basket: [{ dishId: 'far', quantity: 1 }] },
  Anna: { email: 'anna@example.test', address: '203.0.113.11', basket: [{ dishId: 'far', quantity: 2 }] },
};

type CustomerName = keyof typeof customers;

const names = Object.keys(customers) as CustomerName[];
const accepted: CustomerName[] = ['Léa', 'Hugo', 'Inès', 'Tom'];

describe('A market day’s troubles with Stripe', () => {
  let production: Production;
  let app: INestApplication;
  let stripe: FakeStripe;
  let dashboard: StripeDashboard;
  let vendor: VendorTakingOrders;
  const paymentIds: Partial<Record<CustomerName, string>> = {};
  const orderIds: Partial<Record<CustomerName, string>> = {};
  const codes: Partial<Record<CustomerName, string>> = {};

  const paymentOf = (name: CustomerName) => paymentIds[name] ?? '';
  const orderOf = (name: CustomerName) => orderIds[name] ?? '';
  const listed = () => vendor.todaysOrders(antony.id);
  const stateOf = (orders: ListedOrder[], name: CustomerName) => orders.find(({ customerName }) => customerName === name)?.state;
  const listedAs = async (name: CustomerName, state: string) => stateOf(await eventually(listed, (orders) => stateOf(orders, name) === state), name);
  const recorded = async (type: string, name: CustomerName) =>
    (await app.get(EventStore).load(`ordering-order-book/${vendor.id}/${antony.id}/${THURSDAY}`)).filter((event) => event.type === type && event.payload['orderId'] === orderOf(name)).map(({ payload }) => payload);
  const emailsSent = (kind: string) => async () =>
    production.brevo.sent()
      .filter(({ tags }) => tags?.includes(kind))
      .map(({ to: [{ email }], sender }) => [email, sender.name]);
  const recordedOnce = (type: string, name: CustomerName) => eventually(() => recorded(type, name), (events) => events.length === 1);

  beforeAll(async () => {
    production = await Production.boot({ clock: new FakeClock(`${THURSDAY}T07:30:00.000Z`), sweepTime: new SweepTime() });
    ({ app, stripe } = production);
    vendor = await VendorTakingOrders.onboard(app, stripe, odile);
    dashboard = new StripeDashboard(production.stripeUrl, FAKE_STRIPE_KEY, vendor.accountId);
    await vendor.api.setMenu(antony.id, THURSDAY, ['blanquette', 'far']).expect(200);
  });

  afterAll(async () => {
    await production?.stop();
  });

  it('takes nine orders, four of them accepted and paid, each with its code', async () => {
    for (const name of names) {
      const shopper = new Shopper(production, name, customers[name].email, customers[name].address);
      paymentIds[name] = `pi_fake_${(await shopper.checksOut(vendor, antony.id, customers[name].basket)).value()}`;
      await eventually(listed, (orders) => orders.some(({ customerName }) => customerName === name));
      orderIds[name] = await vendor.orderIdOf(antony.id, name);
    }

    for (const name of accepted) {
      await vendor.api.acceptOrder(antony.id, orderOf(name)).expect(204);
      expect(await listedAs(name, 'paid')).toBe('paid');
      codes[name] = await new Shopper(production, name, customers[name].email, customers[name].address).codeFrom(vendor, antony.id, THURSDAY, orderOf(name));
    }
  });

  it('ends the paid order its vendor refunds in full from Stripe’s Dashboard as refunded, its code and a hand-over without it then collecting nothing', async () => {
    await dashboard.refunds(paymentOf('Léa'));

    expect(await listedAs('Léa', 'refunded')).toBe('refunded');
    expect((await vendor.api.enterCode(antony.id, codes.Léa ?? '').expect(200)).body).toMatchObject({ outcome: 'refunded' });
    await vendor.api.handOverWithoutCode(antony.id, orderOf('Léa')).expect(409, { refused: 'refunded' });
  });

  it('emails Léa, under the stall’s name, that the order was refunded', async () => {
    const sent = await eventually(emailsSent('order-refunded'), (emails) => emails.length === 1);

    expect(sent).toEqual([[customers.Léa.email, odile.name]]);
  });

  it('records the amount of a refund in part, the order still collected with its code, then that refund failing', async () => {
    await dashboard.refundsPartOf(paymentOf('Hugo'), 400);

    expect(await recordedOnce('PaymentRefunded', 'Hugo')).toEqual([expect.objectContaining({ paymentId: paymentOf('Hugo'), amount: 400 })]);
    expect(await recorded('OrderRefundedInFull', 'Hugo')).toEqual([]);
    expect((await vendor.api.enterCode(antony.id, codes.Hugo ?? '').expect(200)).body).toMatchObject({ outcome: 'collected' });

    stripe.moveRefundTo(stripe.refundOf(paymentOf('Hugo')), 'failed');

    expect(await recordedOnce('RefundFailed', 'Hugo')).toEqual([expect.objectContaining({ paymentId: paymentOf('Hugo'), amount: 400 })]);
    expect(await listedAs('Hugo', 'collected')).toBe('collected');
  });

  it('emails Hugo, under the stall’s name, the refund in part made', async () => {
    const sent = await eventually(emailsSent('refund-made'), (emails) => emails.length === 1);

    expect(sent).toEqual([[customers.Hugo.email, odile.name]]);
  });

  it('ends the paid order disputed before collection as disputed, refusing its hand-over, then records the dispute lost', async () => {
    stripe.openDisputeOn(paymentOf('Inès'));

    expect(await listedAs('Inès', 'disputed')).toBe('disputed');
    await vendor.api.handOverWithoutCode(antony.id, orderOf('Inès')).expect(409, { refused: 'disputed' });

    stripe.moveDisputeTo(stripe.disputeOf(paymentOf('Inès')), 'lost');

    expect(await recordedOnce('DisputeLost', 'Inès')).toEqual([expect.objectContaining({ disputeId: stripe.disputeOf(paymentOf('Inès')) })]);
  });

  it('leaves an order disputed after its collection collected, then records the dispute won', async () => {
    expect((await vendor.api.enterCode(antony.id, codes.Tom ?? '').expect(200)).body).toMatchObject({ outcome: 'collected' });

    stripe.openDisputeOn(paymentOf('Tom'));

    expect(await recordedOnce('PaymentDisputed', 'Tom')).toEqual([expect.objectContaining({ disputeId: stripe.disputeOf(paymentOf('Tom')), amount: 800 })]);
    expect(await recorded('OrderDisputed', 'Tom')).toEqual([]);

    stripe.moveDisputeTo(stripe.disputeOf(paymentOf('Tom')), 'won');

    expect(await recordedOnce('DisputeWon', 'Tom')).toEqual([expect.objectContaining({ disputeId: stripe.disputeOf(paymentOf('Tom')) })]);
    expect(await listedAs('Tom', 'collected')).toBe('collected');
  });

  it('refunds the payment its vendor captured by hand in Stripe’s Dashboard before answering, the order ended and refusing an answer', async () => {
    await dashboard.captures(paymentOf('Sami'));

    expect(await listedAs('Sami', 'captured-by-hand')).toBe('captured-by-hand');
    expect(await eventually(async () => stripe.refundsOn(vendor.accountId), (refunds) => refunds.includes(paymentOf('Sami')))).toContain(paymentOf('Sami'));
    await vendor.api.acceptOrder(antony.id, orderOf('Sami')).expect(409, { refused: 'captured-by-hand' });
  });

  it('emails Sami, under the stall’s name, once the payment captured by hand is refunded, that the order was refunded', async () => {
    const sent = await eventually(emailsSent('order-refunded'), (emails) => emails.length === 2);

    expect(sent).toEqual([[customers.Léa.email, odile.name], [customers.Sami.email, odile.name]]);
  });

  it('ends the order awaiting an answer whose hold expires at Stripe as released', async () => {
    stripe.expireHold(paymentOf('Zoé'));

    expect(await listedAs('Zoé', 'released')).toBe('released');
    await vendor.api.acceptOrder(antony.id, orderOf('Zoé')).expect(409, { refused: 'released' });
  });

  it('answers 503 to a checkout while Stripe is unreachable', async () => {
    stripe.goUnreachable();

    await Visitor.at(app, '203.0.113.10')
      .startCheckout(vendor.subdomain, { marketId: antony.id, basket: [{ dishId: 'far', quantity: 1 }], customerName: 'Rose' })
      .expect(503);

    stripe.comeBack();
  });

  it('accepts an order while Stripe is unreachable, taking its payment once Stripe is back', async () => {
    stripe.goUnreachable();

    await vendor.api.acceptOrder(antony.id, orderOf('Nina')).expect(204);
    expect(await listedAs('Nina', 'accepted')).toBe('accepted');

    stripe.comeBack();

    expect(await listedAs('Nina', 'paid')).toBe('paid');
  });

  it('takes the payment of an accepted order, though Stripe answered 500 to its capture once', async () => {
    stripe.failTheNextCall();

    await vendor.api.acceptOrder(antony.id, orderOf('Anna')).expect(204);

    expect(await listedAs('Anna', 'paid')).toBe('paid');
  });

  it('withdraws the order awaiting an answer once Stripe restricts the vendor’s card payments, releasing its hold, checkout then refused', async () => {
    stripe.restrictCardPayments(vendor.accountId);

    expect(await listedAs('Max', 'withdrawn')).toBe('withdrawn');
    expect(await eventually(async () => stripe.releasedHoldsOn(vendor.accountId), (holds) => holds.includes(paymentOf('Max')))).toContain(paymentOf('Max'));
    expect((await new Visitor(app).ordering(vendor.subdomain)).body).toEqual({ canTakePayments: false });
    await Visitor.at(app, '203.0.113.9')
      .startCheckout(vendor.subdomain, { marketId: antony.id, basket: [{ dishId: 'far', quantity: 1 }], customerName: 'Rose' })
      .expect(409, { refused: 'not-taking-orders' });
  });

  it('closes the day with each order where its trouble left it', async () => {
    expect(Object.fromEntries((await listed()).map(({ customerName, state }) => [customerName, state]))).toEqual({
      Léa: 'refunded',
      Hugo: 'collected',
      Inès: 'disputed',
      Tom: 'collected',
      Sami: 'captured-by-hand',
      Zoé: 'released',
      Nina: 'paid',
      Max: 'withdrawn',
      Anna: 'paid',
    });
  });
});
