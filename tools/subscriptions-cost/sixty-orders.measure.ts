import { afterAll, beforeAll, describe, it } from 'vitest';
import { eventually } from '../../apps/api/src/app/testing/api-postgres-app';
import { FakeClock } from '../../apps/api/src/app/testing/fake-clock';
import { Production } from '../../apps/api/src/app/testing/production';
import { Shopper } from '../../apps/api/src/app/testing/shopper';
import { SweepsByHand } from '../../apps/api/src/app/testing/sweeps-by-hand';
import { ListedOrder, VendorTakingOrders } from '../../apps/api/src/app/testing/vendor-taking-orders';
import { Visitor } from '../../apps/api/src/app/testing/visitor';
import { Subscriptions } from '../../apps/api/src/app/event-sourcing/subscriptions';
import { CountedStatements } from './counted-statements';

const TUESDAY = '2026-12-22';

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

const ORDERS = Number(process.env['ORDERS'] ?? 60);
const EVERY_MS = Number(process.env['EVERY_MS'] ?? 2000);
const A_TICK_AND_MORE_MS = 65_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe(`${ORDERS} orders at three stalls, one every ${EVERY_MS} ms, each accepted and paid`, () => {
  let production: Production;
  let vendors: VendorTakingOrders[];

  beforeAll(async () => {
    production = await Production.boot({ clock: new FakeClock(`${TUESDAY}T07:30:00.000Z`), sweeps: new SweepsByHand() });
    vendors = await Promise.all(stalls.map((stall) => VendorTakingOrders.onboard(production.app, production.stripe, stall)));
    await Promise.all(vendors.map(({ api }, stall) => api.setMenu(sceaux.id, TUESDAY, stalls[stall].dishes.map(({ itemId }) => itemId)).expect(200)));
    await Promise.all(
      vendors.map(({ subdomain }) =>
        eventually(
          async () => (await new Visitor(production.app).storefront(subdomain)).body,
          (body) => body.upcomingMarkets?.some((day: { date: string; inProgress: boolean }) => day.date === TUESDAY && day.inProgress),
        ),
      ),
    );
    await sleep(2000);
  });

  afterAll(async () => {
    await production?.stop();
  });

  const listedFor = (vendor: VendorTakingOrders, agrees: (orders: ListedOrder[]) => boolean) =>
    eventually(() => vendor.todaysOrders(sceaux.id), agrees, 60_000);

  async function orderedAndAccepted(order: number): Promise<void> {
    const stall = order % stalls.length;
    const vendor = vendors[stall];
    const name = `Client ${order}`;
    const shopper = new Shopper(production, name, `client-${order}@example.test`, `203.0.113.${order + 1}`);
    await shopper.checksOut(vendor, sceaux.id, [{ dishId: stalls[stall].dishes[order % 2].itemId, quantity: 1 }]);
    const listed = await listedFor(vendor, (orders) => orders.some(({ customerName }) => customerName === name));
    await vendor.api.acceptOrder(sceaux.id, listed.filter(({ customerName }) => customerName === name)[0].orderId).expect(204);
  }

  it('counts every statement the api sends to Postgres', async () => {
    const statements = CountedStatements.fromNowOn();
    const answered: Promise<void>[] = [];
    for (let order = 0; order < ORDERS; order++) {
      answered.push(orderedAndAccepted(order));
      await sleep(EVERY_MS);
    }
    await Promise.all(answered);
    await Promise.all(vendors.map((vendor) => listedFor(vendor, (orders) => orders.length === ORDERS / stalls.length && orders.every(({ state }) => state === 'paid'))));
    await sleep(A_TICK_AND_MORE_MS);

    console.table({
      subscriptions: production.app.get(Subscriptions).status().length,
      orders: ORDERS,
      ...statements.byKind(),
    });
  });
});
