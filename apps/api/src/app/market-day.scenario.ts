import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { PostgresHarness, startPostgres } from '@market-miam/testing';
import { Clock, Url } from '@market-miam/common';
import { EventStore, SHREDDED } from '@market-miam/event-sourcing';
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

const TUESDAY = '2026-12-22';
const NEXT_TUESDAY = '2026-12-29';

const sceaux = { id: 'market-1', name: 'Marché de Sceaux', codePostal: '92330', town: 'Sceaux' };

const tuesdaysAtSceaux = { scheduleId: 'tuesdays', startDate: TUESDAY, market: sceaux, days: [{ day: 'TUE', startTime: '08:00', endTime: '13:00' }], frequency: { weeks: 1 } };

const stalls = [
  {
    email: 'marie@example.com',
    subdomain: 'chez-marie',
    name: 'Chez Marie',
    schedule: tuesdaysAtSceaux,
    dishes: [
      { itemId: 'bourguignon', name: 'Bœuf bourguignon', description: 'Mijoté', price: 1300, allergens: [] },
      { itemId: 'tarte', name: 'Tarte du jour', description: 'Selon la saison', price: 450, allergens: ['gluten', 'eggs'] },
    ],
  },
  {
    email: 'paul@example.com',
    subdomain: 'fournil-paul',
    name: 'Le Fournil de Paul',
    schedule: tuesdaysAtSceaux,
    dishes: [
      { itemId: 'quiche', name: 'Quiche lorraine', description: 'Au lard fumé', price: 800, allergens: ['gluten', 'eggs', 'milk'] },
      { itemId: 'flan', name: 'Flan pâtissier', description: 'À la vanille', price: 350, allergens: ['gluten', 'eggs', 'milk'] },
    ],
  },
  {
    email: 'lina@example.com',
    subdomain: 'saveurs-lina',
    name: 'Saveurs de Lina',
    schedule: tuesdaysAtSceaux,
    dishes: [
      { itemId: 'couscous', name: 'Couscous royal', description: 'Merguez et poulet', price: 1400, allergens: ['gluten'] },
      { itemId: 'baklava', name: 'Baklava', description: 'Aux pistaches', price: 300, allergens: ['gluten', 'nuts'] },
    ],
  },
];

const customers = [
  { name: 'Léa', email: 'lea@example.test', address: '203.0.113.1', stall: 0, basket: [{ dishId: 'bourguignon', quantity: 2 }] },
  { name: 'Hugo', email: 'hugo@example.test', address: '203.0.113.2', stall: 0, basket: [{ dishId: 'tarte', quantity: 1 }] },
  { name: 'Inès', email: 'ines@example.test', address: '203.0.113.3', stall: 1, basket: [{ dishId: 'quiche', quantity: 1 }] },
  { name: 'Tom', email: 'tom@example.test', address: '203.0.113.4', stall: 1, basket: [{ dishId: 'flan', quantity: 2 }] },
  { name: 'Sami', email: 'sami@example.test', address: '203.0.113.5', stall: 2, basket: [{ dishId: 'couscous', quantity: 1 }] },
  { name: 'Zoé', email: 'zoe@example.test', address: '203.0.113.6', stall: 2, basket: [{ dishId: 'baklava', quantity: 3 }] },
];

const accepted = ['Léa', 'Hugo', 'Inès', 'Sami'];
const refused = ['Tom'];

type ListedOrder = { orderId: string; number: number; customerName: string; state: string };

describe('A market day at Sceaux, three vendors at once', () => {
  let postgres: PostgresHarness;
  let auth0: FakeAuth0;
  let stripe: FakeStripe;
  let stripeUrl: string;
  let app: INestApplication;
  let clock: FakeClock;
  const sweeps = new SweepsByHand();
  let vendors: VendorTakingOrders[];
  const orderIds = new Map<string, string>();
  const codes = new Map<string, string>();

  const customer = (name: string) => customers.find((candidate) => candidate.name === name) ?? customers[0];
  const listOf = async (stall: number) => (await vendors[stall].api.todaysOrders(sceaux.id)).body as ListedOrder[];

  beforeAll(async () => {
    postgres = await startPostgres();
    auth0 = new FakeAuth0();
    stripe = new FakeStripe();
    stripeUrl = await stripe.start();
    stripe.holdsEventDestination(PAYMENTS_EVENT_DESTINATION);
    clock = new FakeClock(`${TUESDAY}T07:30:00.000Z`);
    app = await bootProductionApp({
      connectionString: postgres.connectionString,
      auth0Issuer: await auth0.start(),
      stripeUrl,
      clock,
      sweeps,
    });
    stripe.notifies(new StripeDelivery(`${await app.getUrl()}/`, app.get(Clock)));
    vendors = await Promise.all(stalls.map((stall) => VendorTakingOrders.onboard(app, stripe, stall)));
  });

  afterAll(async () => {
    await app?.close();
    await auth0?.stop();
    await stripe?.stop();
    await postgres?.stop();
  });

  it('opens the same Tuesday at Sceaux for three vendors, each with their own menu', async () => {
    await Promise.all(vendors.map(({ api }, stall) => api.setMenu(sceaux.id, TUESDAY, stalls[stall].dishes.map(({ itemId }) => itemId)).expect(200)));

    const storefronts = await Promise.all(
      vendors.map(({ subdomain }) =>
        eventually(
          async () => (await new Visitor(app).storefront(subdomain)).body,
          (body) => body.upcomingMarkets?.some((day: { date: string; inProgress: boolean }) => day.date === TUESDAY && day.inProgress),
        ),
      ),
    );
    storefronts.forEach((storefront, stall) => {
      expect(storefront.upcomingMarkets).toContainEqual(expect.objectContaining({ marketId: sceaux.id, date: TUESDAY, inProgress: true }));
      expect(storefront.items.map(({ itemId }: { itemId: string }) => itemId)).toEqual(stalls[stall].dishes.map(({ itemId }) => itemId));
    });
  });

  it('takes orders at the three stalls in parallel, each vendor listing only their own, numbered from 1', async () => {
    await Promise.all(
      customers.map(async ({ name, email, address, stall, basket }) => {
        const { subdomain, accountId } = vendors[stall];
        const checkout = await Visitor.at(app, address).startCheckout(subdomain, { marketId: sceaux.id, basket, customerName: name }).expect(200);
        await new StripeCustomer(stripeUrl, FAKE_STRIPE_KEY, accountId, email).pays(new Url(checkout.body.url));
      }),
    );

    const lists = await Promise.all(
      vendors.map(({ api }) => eventually(async () => (await api.todaysOrders(sceaux.id)).body as ListedOrder[], (orders) => orders.length === 2)),
    );
    lists.forEach((orders, stall) => {
      expect(orders.map(({ customerName }) => customerName).sort()).toEqual(customers.filter((customer) => customer.stall === stall).map(({ name }) => name).sort());
      expect(orders.map(({ number }) => number).sort()).toEqual([1, 2]);
    });
    lists.flat().forEach(({ customerName, orderId }) => orderIds.set(customerName, orderId));
  });

  it('lets the vendors answer in parallel, each accepted order paid with a code, the refused one’s hold released', async () => {
    await Promise.all(
      vendors.map(async ({ api }, stall) => {
        for (const { name } of customers.filter((candidate) => candidate.stall === stall)) {
          if (accepted.includes(name)) {
            await api.acceptOrder(sceaux.id, orderIds.get(name) ?? '').expect(204);
          }
          if (refused.includes(name)) {
            await api.refuseOrder(sceaux.id, orderIds.get(name) ?? '').expect(204);
          }
        }
      }),
    );

    const states = await Promise.all(
      vendors.map((_, stall) =>
        eventually(
          () => listOf(stall),
          (orders) => orders.every(({ customerName, state }) => !accepted.includes(customerName) || state === 'paid'),
        ),
      ),
    );
    expect(Object.fromEntries(states.flat().map(({ customerName, state }) => [customerName, state]))).toEqual({
      Léa: 'paid',
      Hugo: 'paid',
      Inès: 'paid',
      Tom: 'refused',
      Sami: 'paid',
      Zoé: 'awaiting-answer',
    });
    for (const name of accepted) {
      const { stall, address } = customer(name);
      const order = (await Visitor.at(app, address).order(vendors[stall].subdomain, sceaux.id, TUESDAY, orderIds.get(name) ?? '').expect(200)).body;
      expect(order).toEqual({ state: 'paid', code: expect.stringMatching(/^\d{6}$/) });
      codes.set(name, order.code);
    }
    expect(await eventually(async () => stripe.releasedHoldsOn(vendors[customer('Tom').stall].accountId), (holds) => holds.length === 1)).toHaveLength(1);
  });

  it('expires the order nobody answered on the expiries’ sweep ten minutes later, releasing its hold', async () => {
    const { stall } = customer('Zoé');
    clock.moveTo(`${TUESDAY}T07:41:00.000Z`);

    sweeps.expireUnansweredOrders();

    const orders = await eventually(() => listOf(stall), (listed) => listed.some(({ customerName, state }) => customerName === 'Zoé' && state === 'expired'));
    expect(orders).toContainEqual(expect.objectContaining({ customerName: 'Zoé', state: 'expired' }));
    expect(await eventually(async () => stripe.releasedHoldsOn(vendors[stall].accountId), (holds) => holds.length === 1)).toHaveLength(1);
  });

  it('refuses the next customer a dish its vendor marked sold out as its last portion went', async () => {
    const { api, subdomain } = vendors[customer('Hugo').stall];

    await api.markSoldOut(sceaux.id, TUESDAY, 'tarte').expect(200);

    const day = await eventually(async () => (await api.marketDay(sceaux.id, TUESDAY)).body, (body) => body.soldOutItemIds?.includes('tarte'));
    expect(day.soldOutItemIds).toEqual(['tarte']);
    await Visitor.at(app, '203.0.113.7')
      .startCheckout(subdomain, { marketId: sceaux.id, basket: [{ dishId: 'tarte', quantity: 1 }], customerName: 'Nina' })
      .expect(409, { refused: 'sold-out' });
  });

  it('collects each stall’s order from codes typed at the three stalls at once, a code from another stall matching nothing', async () => {
    clock.moveTo(`${TUESDAY}T11:00:00.000Z`);
    const [marie, paul, lina] = vendors;

    const [atMarie, atPaul, atLina] = await Promise.all([
      marie.api.enterCode(sceaux.id, codes.get('Léa') ?? '').expect(200),
      paul.api.enterCode(sceaux.id, codes.get('Inès') ?? '').expect(200),
      lina.api.enterCode(sceaux.id, codes.get('Inès') ?? '').expect(200),
    ]);

    expect(atMarie.body).toEqual({ outcome: 'collected', order: expect.objectContaining({ number: expect.any(Number), lines: [{ name: 'Bœuf bourguignon', quantity: 2 }] }) });
    expect(atPaul.body).toEqual({ outcome: 'collected', order: expect.objectContaining({ lines: [{ name: 'Quiche lorraine', quantity: 1 }] }) });
    expect(atLina.body).toEqual({ outcome: 'unmatched' });
  });

  it('hands over without its code the order of a customer who lost it', async () => {
    const { stall } = customer('Hugo');

    await vendors[stall].api.handOverWithoutCode(sceaux.id, orderIds.get('Hugo') ?? '').expect(204);

    const orders = await eventually(() => listOf(stall), (listed) => listed.some(({ customerName, state }) => customerName === 'Hugo' && state === 'collected-without-code'));
    expect(orders).toContainEqual(expect.objectContaining({ customerName: 'Hugo', state: 'collected-without-code' }));
  });

  it('records the paid order nobody collected as not collected on the day’s-end sweep after the market ends', async () => {
    const { stall } = customer('Sami');
    clock.moveTo(`${TUESDAY}T12:05:00.000Z`);

    sweeps.endUncollectedOrders();

    const orders = await eventually(() => listOf(stall), (listed) => listed.some(({ customerName, state }) => customerName === 'Sami' && state === 'not-collected'));
    expect(orders).toContainEqual(expect.objectContaining({ customerName: 'Sami', state: 'not-collected' }));
  });

  it('erases the day’s customer details on the customer details’ sweep after midnight, Paris time', async () => {
    clock.moveTo(`${TUESDAY}T23:05:00.000Z`);

    sweeps.eraseCustomerDetails();

    const placed = await eventually(
      async () => (await Promise.all(vendors.map(({ id }) => app.get(EventStore).load(`ordering-order-book/${id}/${sceaux.id}/${TUESDAY}`)))).flat().filter(({ type }) => type === 'OrderPlaced'),
      (events) => events.every(({ payload }) => payload['customerEmail'] === SHREDDED),
    );
    expect(placed).toHaveLength(customers.length);
    placed.forEach(({ payload }) => {
      expect(payload['customerEmail']).toBe(SHREDDED);
      expect(payload['customerName']).toBe(SHREDDED);
    });
  });

  it('opens next Tuesday with every list empty, a new order numbered 1 again', async () => {
    clock.moveTo(`${NEXT_TUESDAY}T07:30:00.000Z`);
    const { api, subdomain, accountId } = vendors[customer('Léa').stall];
    await api.setMenu(sceaux.id, NEXT_TUESDAY, ['bourguignon', 'tarte']).expect(200);

    expect(await Promise.all(vendors.map((_, stall) => listOf(stall)))).toEqual([[], [], []]);
    const checkout = await Visitor.at(app, customer('Léa').address)
      .startCheckout(subdomain, { marketId: sceaux.id, basket: [{ dishId: 'tarte', quantity: 2 }], customerName: 'Léa' })
      .expect(200);
    await new StripeCustomer(stripeUrl, FAKE_STRIPE_KEY, accountId, customer('Léa').email).pays(new Url(checkout.body.url));

    const orders = await eventually(() => listOf(customer('Léa').stall), (listed) => listed.length === 1);
    expect(orders).toEqual([expect.objectContaining({ number: 1, customerName: 'Léa', state: 'awaiting-answer' })]);
  });
});
