import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { PostgresHarness, startPostgres } from '@market-miam/testing';
import { Clock } from '@market-miam/common';
import { bootProductionApp } from './testing/api-production-app';
import { eventually } from './testing/api-postgres-app';
import { FakeAuth0 } from './testing/fake-auth0';
import { FakeClock } from './testing/fake-clock';
import { FakeStripe } from './testing/fake-stripe';
import { StripeDelivery } from './testing/stripe-delivery';
import { PAYMENTS_EVENT_DESTINATION } from './testing/stripe-events';
import { SweepsByHand } from './testing/sweeps-by-hand';
import { VendorTakingOrders } from './testing/vendor-taking-orders';
import { Visitor } from './testing/visitor';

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

describe('A market day at Sceaux, three vendors at once', () => {
  let postgres: PostgresHarness;
  let auth0: FakeAuth0;
  let stripe: FakeStripe;
  let app: INestApplication;
  let clock: FakeClock;
  let vendors: VendorTakingOrders[];

  beforeAll(async () => {
    postgres = await startPostgres();
    auth0 = new FakeAuth0();
    stripe = new FakeStripe();
    const stripeUrl = await stripe.start();
    stripe.holdsEventDestination(PAYMENTS_EVENT_DESTINATION);
    clock = new FakeClock(`${TUESDAY}T07:30:00.000Z`);
    app = await bootProductionApp({
      connectionString: postgres.connectionString,
      auth0Issuer: await auth0.start(),
      stripeUrl,
      clock,
      sweeps: new SweepsByHand(),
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
});
