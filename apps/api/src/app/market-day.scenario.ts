import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { EventStore, SHREDDED } from '@market-miam/event-sourcing';
import { eventually } from './testing/api-postgres-app';
import { FakeClock } from './testing/fake-clock';
import { FakeStripe } from './testing/fake-stripe';
import { Production } from './testing/production';
import { Shopper } from './testing/shopper';
import { SweepTime } from './testing/sweep-time';
import { ListedOrder, VendorTakingOrders } from './testing/vendor-taking-orders';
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

const customers = {
  Léa: { email: 'lea@example.test', address: '203.0.113.1', stall: 0, basket: [{ dishId: 'bourguignon', quantity: 2 }] },
  Hugo: { email: 'hugo@example.test', address: '203.0.113.2', stall: 0, basket: [{ dishId: 'tarte', quantity: 1 }] },
  Inès: { email: 'ines@example.test', address: '203.0.113.3', stall: 1, basket: [{ dishId: 'quiche', quantity: 1 }] },
  Tom: { email: 'tom@example.test', address: '203.0.113.4', stall: 1, basket: [{ dishId: 'flan', quantity: 2 }] },
  Sami: { email: 'sami@example.test', address: '203.0.113.5', stall: 2, basket: [{ dishId: 'couscous', quantity: 1 }] },
  Zoé: { email: 'zoe@example.test', address: '203.0.113.6', stall: 2, basket: [{ dishId: 'baklava', quantity: 3 }] },
  Max: { email: 'max@example.test', address: '203.0.113.8', stall: 0, basket: [{ dishId: 'bourguignon', quantity: 1 }] },
};

type CustomerName = keyof typeof customers;

const names = Object.keys(customers) as CustomerName[];
const accepted: CustomerName[] = ['Léa', 'Hugo', 'Inès', 'Sami'];
const refused: CustomerName[] = ['Tom'];

describe('A market day at Sceaux, three vendors at once', () => {
  let production: Production;
  let app: INestApplication;
  let stripe: FakeStripe;
  let clock: FakeClock;
  const sweepTime = new SweepTime();
  let vendors: VendorTakingOrders[];
  let shoppers: Record<CustomerName, Shopper>;
  const codes: Partial<Record<CustomerName, string>> = {};

  const stallOf = (name: CustomerName) => vendors[customers[name].stall];
  const namesAt = (stall: number) => names.filter((name) => customers[name].stall === stall);
  const emailsSent = (kind: string) => async () =>
    production.brevo.sent()
      .filter(({ tags }) => tags?.includes(kind))
      .map(({ to: [{ email }], sender }) => [email, sender.name]);
  const statesOf = (orders: ListedOrder[]) => Object.fromEntries(orders.map(({ customerName, state }) => [customerName, state]));

  beforeAll(async () => {
    clock = new FakeClock(`${TUESDAY}T07:30:00.000Z`);
    production = await Production.boot({ clock, sweepTime });
    ({ app, stripe } = production);
    vendors = await Promise.all(stalls.map((stall) => VendorTakingOrders.onboard(app, stripe, stall)));
    shoppers = Object.fromEntries(names.map((name) => [name, new Shopper(production, name, customers[name].email, customers[name].address)])) as Record<CustomerName, Shopper>;
  });

  afterAll(async () => {
    await production?.stop();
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
    await Promise.all(names.map((name) => shoppers[name].checksOut(stallOf(name), sceaux.id, customers[name].basket)));

    const lists = await Promise.all(vendors.map((vendor, stall) => eventually(() => vendor.todaysOrders(sceaux.id), (orders) => orders.length === namesAt(stall).length)));
    lists.forEach((orders, stall) => {
      expect(orders.map(({ customerName }) => customerName).sort()).toEqual(namesAt(stall).sort());
      expect(orders.map(({ number }) => number).sort()).toEqual(namesAt(stall).map((_, index) => index + 1));
    });
  });

  it('emails each customer that their stall received the order, under the stall’s name, replies going to its vendor', async () => {
    const sent = await eventually(async () => production.brevo.sent().filter(({ tags }) => tags?.includes('order-received')), (emails) => emails.length === names.length);

    expect(sent.map(({ to: [{ email }], sender, replyTo }) => [email, sender.name, replyTo?.email]).sort()).toEqual(
      names.map((name) => [customers[name].email, stalls[customers[name].stall].name, stalls[customers[name].stall].email]).sort(),
    );
  });

  it('emails each stall’s vendor, under Market Miam’s name, every order to answer', async () => {
    const sent = await eventually(emailsSent('order-to-answer'), (emails) => emails.length === names.length);

    expect(sent.sort()).toEqual(names.map((name) => [stalls[customers[name].stall].email, 'Market Miam']).sort());
  });

  it('cancels the order its customer gives up before the stall answers, releasing its hold', async () => {
    const marie = stallOf('Max');
    const orderId = await marie.orderIdOf(sceaux.id, 'Max');

    await shoppers.Max.cancels(marie, sceaux.id, TUESDAY, orderId);

    const orders = await eventually(() => marie.todaysOrders(sceaux.id), (listed) => statesOf(listed)['Max'] === 'cancelled');
    expect(statesOf(orders)).toEqual({ Léa: 'awaiting-answer', Hugo: 'awaiting-answer', Max: 'cancelled' });
    expect(await shoppers.Max.orderAt(marie, sceaux.id, TUESDAY, orderId)).toMatchObject({ state: 'cancelled' });
    expect(await eventually(async () => stripe.releasedHoldsOn(marie.accountId), (holds) => holds.length === 1)).toHaveLength(1);
  });

  it('emails Max, under the stall’s name, that the cancelled order ended', async () => {
    const sent = await eventually(emailsSent('order-ended'), (emails) => emails.length === 1);

    expect(sent).toEqual([[customers.Max.email, stalls[customers.Max.stall].name]]);
  });

  it('lets the vendors answer in parallel, each accepted order paid with a code, the one whose dish sold out refused and its hold released', async () => {
    await Promise.all(
      vendors.map(async (vendor, stall) => {
        for (const name of namesAt(stall)) {
          if (accepted.includes(name)) {
            await vendor.api.acceptOrder(sceaux.id, await vendor.orderIdOf(sceaux.id, name)).expect(204);
          }
          if (refused.includes(name)) {
            await Promise.all(customers[name].basket.map(({ dishId }) => vendor.api.markSoldOut(sceaux.id, TUESDAY, dishId).expect(200)));
          }
        }
      }),
    );

    const lists = await Promise.all(
      vendors.map((vendor) =>
        eventually(
          () => vendor.todaysOrders(sceaux.id),
          (orders) => orders.every(({ customerName, state }) => !accepted.includes(customerName as CustomerName) || state === 'paid'),
        ),
      ),
    );
    expect(statesOf(lists.flat())).toEqual({ Léa: 'paid', Hugo: 'paid', Inès: 'paid', Tom: 'refused', Sami: 'paid', Zoé: 'awaiting-answer', Max: 'cancelled' });
    for (const name of accepted) {
      codes[name] = await shoppers[name].codeFrom(stallOf(name), sceaux.id, TUESDAY, await stallOf(name).orderIdOf(sceaux.id, name));
    }
    expect(await eventually(async () => stripe.releasedHoldsOn(stallOf('Tom').accountId), (holds) => holds.length === 1)).toHaveLength(1);
  });

  it('emails each accepted customer their code, under the stall’s name', async () => {
    const sent = await eventually(emailsSent('order-paid'), (emails) => emails.length === accepted.length);

    expect(sent.sort()).toEqual(accepted.map((name) => [customers[name].email, stalls[customers[name].stall].name]).sort());
  });

  it('emails Tom, under the stall’s name, that the order refused for a sold-out dish ended', async () => {
    const sent = await eventually(emailsSent('order-ended'), (emails) => emails.length === 2);

    expect(sent.slice(1)).toEqual([[customers.Tom.email, stalls[customers.Tom.stall].name]]);
  });

  it('expires the order nobody answered on the expiries’ sweep fifteen minutes later, releasing its hold', async () => {
    clock.moveTo(`${TUESDAY}T07:46:00.000Z`);

    sweepTime.aMinutePasses();

    const orders = await eventually(() => stallOf('Zoé').todaysOrders(sceaux.id), (listed) => statesOf(listed)['Zoé'] === 'expired');
    expect(statesOf(orders)).toEqual({ Sami: 'paid', Zoé: 'expired' });
    expect(await eventually(async () => stripe.releasedHoldsOn(stallOf('Zoé').accountId), (holds) => holds.length === 1)).toHaveLength(1);
  });

  it('emails Zoé, under the stall’s name, that the expired order ended', async () => {
    const sent = await eventually(emailsSent('order-ended'), (emails) => emails.length === 3);

    expect(sent.slice(2)).toEqual([[customers.Zoé.email, stalls[customers.Zoé.stall].name]]);
  });

  it('refuses the next customer a dish its vendor marked sold out as its last portion went', async () => {
    const { api, subdomain } = stallOf('Hugo');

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
      marie.api.enterCode(sceaux.id, codes.Léa ?? '').expect(200),
      paul.api.enterCode(sceaux.id, codes.Inès ?? '').expect(200),
      lina.api.enterCode(sceaux.id, codes.Inès ?? '').expect(200),
    ]);

    expect(atMarie.body).toEqual({ outcome: 'collected', order: expect.objectContaining({ number: expect.any(Number), lines: [{ name: 'Bœuf bourguignon', quantity: 2, dishId: 'bourguignon' }] }) });
    expect(atPaul.body).toEqual({ outcome: 'collected', order: expect.objectContaining({ lines: [{ name: 'Quiche lorraine', quantity: 1, dishId: 'quiche' }] }) });
    expect(atLina.body).toEqual({ outcome: 'unmatched' });
  });

  it('hands over without its code the order of a customer who lost it', async () => {
    const marie = stallOf('Hugo');

    await marie.api.handOverWithoutCode(sceaux.id, await marie.orderIdOf(sceaux.id, 'Hugo')).expect(204);

    const orders = await eventually(() => marie.todaysOrders(sceaux.id), (listed) => statesOf(listed)['Hugo'] === 'collected-without-code');
    expect(statesOf(orders)).toEqual({ Léa: 'collected', Hugo: 'collected-without-code', Max: 'cancelled' });
  });

  it('emails Hugo, under the stall’s name, that the order was handed over without the code', async () => {
    const sent = await eventually(emailsSent('order-handed-over-without-code'), (emails) => emails.length === 1);

    expect(sent).toEqual([[customers.Hugo.email, stalls[customers.Hugo.stall].name]]);
  });

  it('records the paid order nobody collected as not collected on the day’s-end sweep after the market ends', async () => {
    clock.moveTo(`${TUESDAY}T12:05:00.000Z`);

    sweepTime.aMinutePasses();

    const orders = await eventually(() => stallOf('Sami').todaysOrders(sceaux.id), (listed) => statesOf(listed)['Sami'] === 'not-collected');
    expect(statesOf(orders)).toEqual({ Sami: 'not-collected', Zoé: 'expired' });
  });

  it('emails Sami, under the stall’s name, that the stall recorded no hand-over', async () => {
    const sent = await eventually(emailsSent('order-left-uncollected'), (emails) => emails.length === 1);

    expect(sent).toEqual([[customers.Sami.email, stalls[customers.Sami.stall].name]]);
  });

  it('erases the day’s customer details on the customer details’ sweep after midnight, Paris time', async () => {
    clock.moveTo(`${TUESDAY}T23:05:00.000Z`);

    sweepTime.anHourPasses();

    const placed = await eventually(
      async () => (await Promise.all(vendors.map(({ id }) => app.get(EventStore).load(`ordering-order-book/${id}/${sceaux.id}/${TUESDAY}`)))).flat().filter(({ type }) => type === 'OrderPlaced'),
      (events) => events.every(({ payload }) => payload['customerEmail'] === SHREDDED),
    );
    expect(placed).toHaveLength(names.length);
    placed.forEach(({ payload }) => {
      expect(payload['customerEmail']).toBe(SHREDDED);
      expect(payload['customerName']).toBe(SHREDDED);
    });
  });

  it('opens next Tuesday with every list empty, a new order numbered 1 again', async () => {
    clock.moveTo(`${NEXT_TUESDAY}T07:30:00.000Z`);
    const marie = stallOf('Léa');
    await marie.api.setMenu(sceaux.id, NEXT_TUESDAY, ['bourguignon', 'tarte']).expect(200);

    expect(await Promise.all(vendors.map((vendor) => vendor.todaysOrders(sceaux.id)))).toEqual([[], [], []]);
    await shoppers.Léa.checksOut(marie, sceaux.id, [{ dishId: 'tarte', quantity: 2 }]);

    const orders = await eventually(() => marie.todaysOrders(sceaux.id), (listed) => listed.length === 1);
    expect(orders).toEqual([expect.objectContaining({ number: 1, customerName: 'Léa', state: 'awaiting-answer' })]);
  });
});
