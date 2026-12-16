import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Clock, Url } from '@market-miam/common';
import { PostgresHarness, startPostgres } from '@market-miam/testing';
import { DataEncryptionKeyStore, SHREDDED, StoredEvent } from '@market-miam/event-sourcing';
import { bootProductionApp } from './testing/api-production-app';
import { eventually } from './testing/api-postgres-app';
import { FakeAuth0 } from './testing/fake-auth0';
import { FakeClock } from './testing/fake-clock';
import { FAKE_STRIPE_KEY, FakeStripe } from './testing/fake-stripe';
import { StripeDelivery } from './testing/stripe-delivery';
import { SweepsByHand } from './testing/sweeps-by-hand';
import { PAYMENTS_EVENT_DESTINATION } from './testing/stripe-events';
import { StripeCustomer } from './testing/stripe-customer';
import { OperatorApi } from './testing/operator-api';
import { VendorApi } from './testing/vendor-api';
import { Visitor } from './testing/visitor';

const MARIE = 'marie@example.com';

const legalIdentity = {
  siret: '73282932000074',
  legalName: 'Chez Marie SARL',
  street: '12 rue des Halles',
  codePostal: '92330',
  town: 'Sceaux',
  contactEmail: 'contact@chez-marie.fr',
  phone: '06 12 34 56 78',
  vatRegime: 'assujetti',
  mediatorName: 'CM2C',
  mediatorUrl: 'https://www.cm2c.net',
  legalForm: 'SARL',
  shareCapital: '5000',
  registryCity: 'Nanterre',
  legalRepresentative: 'Marie Dupnt',
};

const boeufBourguignon = { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté', price: 1300, allergens: [] };
const pizza = {
  itemId: 'item-2',
  name: 'Pizza',
  description: 'Au feu de bois',
  variants: [
    { name: 'Margherita', description: 'Tomate, mozzarella', price: 1100 },
    { name: 'Pepperoni', description: 'Piquante', price: 1200 },
  ],
  allergens: ['gluten', 'milk'],
};
const tarteDuJour = { itemId: 'item-3', name: 'Tarte du jour', description: 'Selon la saison', price: 450, allergens: ['gluten', 'eggs'] };

const sceaux = { id: 'market-1', name: 'Marché de Sceaux', codePostal: '92330', town: 'Sceaux' };
const bourgLaReine = { id: 'market-2', name: 'Marché de Bourg-la-Reine', codePostal: '92340', town: 'Bourg-la-Reine' };
const chatenay = { id: 'market-3', name: 'Marché de Châtenay', codePostal: '92290', town: 'Châtenay-Malabry' };

type MarketDay = { marketId: string; date: string };

const typesOf = (events: StoredEvent[]): string[] => events.map((event) => event.type);

// One vendor's whole life, on Postgres, through the api as production assembles it: invited,
// given a subdomain, signed in, set up with the mistakes and changes of her first weeks,
// published, erased. Only the edges are faked: who signs in, Auth0's Management API,
// Cloudinary. Run by hand or nightly (`npx nx scenario api`), never in CI.
describe("A vendor's life, from invitation to erasure", () => {
  let postgres: PostgresHarness;
  let auth0: FakeAuth0;
  let stripe: FakeStripe;
  let app: INestApplication;
  let stripeUrl: string;

  beforeAll(async () => {
    postgres = await startPostgres();
    auth0 = new FakeAuth0();
    stripe = new FakeStripe();
    stripeUrl = await stripe.start();
    stripe.holdsEventDestination(PAYMENTS_EVENT_DESTINATION);
    app = await bootProductionApp({ connectionString: postgres.connectionString, auth0Issuer: await auth0.start(), stripeUrl, clock: new FakeClock('2026-12-16T09:00:00.000Z'), sweeps: new SweepsByHand() });
    stripe.notifies(new StripeDelivery(`${await app.getUrl()}/`, app.get(Clock)));
  });

  afterAll(async () => {
    await app?.close();
    await auth0?.stop();
    await stripe?.stop();
    await postgres?.stop();
  });

  it('opens her account, lets her set up and publish, and erases her, account and all', async () => {
    const ops = new OperatorApi(app);
    const visitor = new Visitor(app);

    // Invited: the processor opens her account in Auth0 and records it.
    const marie = await ops.inviteVendor(MARIE);
    const opened = await eventually(() => marie.history(), (events) => typesOf(events).includes('VendorAccountOpened'));
    expect(typesOf(opened)).toEqual(['VendorInvited', 'VendorAccountOpened']);
    expect(auth0.users).toEqual([{ connection: 'email', email: MARIE, app_metadata: { vendorId: marie.id } }]);

    // Given her subdomain: claimed and recorded in one transaction, waiting for her first sign-in.
    await ops.assignSubdomain(marie.id, 'chez-marie').expect(204);
    expect(typesOf(await marie.history())).toEqual(['VendorInvited', 'VendorAccountOpened', 'VendorSubdomainAssigned']);

    // Signed in: the vendor app registers her, and a processor opens her storefront.
    const vendor = new VendorApi(app, marie.id, MARIE);
    await vendor.register().expect(201);
    await eventually(
      async () => (await vendor.storefront()).status,
      (status) => status === 200,
    );

    // Her first weeks before going public: a typo put right, a price changed, a dish retired,
    // a second market, publishing refused until her mentions légales are in.
    await vendor.editStorefront({ name: 'Chez Mari', description: 'Cuisine du marché' }).expect(200);
    await vendor.editStorefront({ name: 'Chez Marie', description: 'Cuisine du marché', phone: '0102030405' }).expect(200);
    await vendor.setCoverPhoto(1).expect(200);
    await vendor.addItem(boeufBourguignon).expect(201);
    await vendor.addItem(pizza).expect(201);
    await vendor.addItem(tarteDuJour).expect(201);
    await vendor
      .reviseItem('item-1', { name: 'Bœuf bourguignon', description: 'Mijoté sept heures', price: 1400, allergens: ['celery'] })
      .expect(200);
    await vendor.retireItem('item-3').expect(200);
    await vendor
      .registerSchedule({ scheduleId: 'schedule-1', startDate: '2026-12-01', market: sceaux, days: [{ day: 'TUE', startTime: '07:00', endTime: '13:00' }], frequency: { weeks: 1 } })
      .expect(201);
    await vendor
      .registerSchedule({ scheduleId: 'schedule-2', startDate: '2026-12-01', market: bourgLaReine, days: [{ day: 'SAT', startTime: '08:00', endTime: '13:30' }], frequency: { weeks: 1 } })
      .expect(201);
    await vendor.publish().expect(400);
    await vendor.provideLegalIdentity(legalIdentity).expect(200);
    await vendor.publish().expect(204);

    // Published, her storefront takes no orders until her Stripe account can take payments.
    const ordering = await eventually(
      async () => await visitor.ordering('chez-marie'),
      (response) => response.status !== 404,
    );
    expect(ordering.status).toBe(200);
    expect(ordering.body).toEqual({ canTakePayments: false });

    // Published, then phase 2 and the weeks after: her VAT rates set and one put right, her
    // mentions légales corrected, a Tuesday at Sceaux called off.
    await vendor.setVatRates({ usualVatBasisPoints: 1000, dishVatBasisPoints: { 'item-2': 2000 } }).expect(200);
    await vendor.setVatRates({ usualVatBasisPoints: 1000, dishVatBasisPoints: {} }).expect(200);
    await vendor.provideLegalIdentity({ ...legalIdentity, legalRepresentative: 'Marie Dupont' }).expect(200);
    const { marketDays } = await eventually(
      async () => (await vendor.upcomingMarketDays()).body,
      (body) => body.marketDays?.some((day: MarketDay) => day.marketId === 'market-2'),
    );
    const [nextTuesday, tuesdayOff] = marketDays.filter((day: MarketDay) => day.marketId === 'market-1');
    await vendor.declareAbsence('schedule-1', { from: tuesdayOff.date, to: tuesdayOff.date }).expect(201);

    const storefront = await eventually(
      async () => (await visitor.storefront('chez-marie')).body,
      (body) =>
        body.editeur?.publicationDirector === 'Marie Dupont' &&
        body.upcomingMarkets?.some((day: { date: string; cancelled: boolean }) => day.date === tuesdayOff.date && day.cancelled),
    );
    expect(storefront).toMatchObject({
      status: 'published',
      name: 'Chez Marie',
      description: 'Cuisine du marché',
      phone: '0102030405',
      items: [
        { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté sept heures', price: 1400, allergens: ['celery'] },
        { itemId: 'item-2', name: 'Pizza', variants: pizza.variants, allergens: ['gluten', 'milk'] },
      ],
      editeur: { legalName: 'Chez Marie SARL', publicationDirector: 'Marie Dupont', vatRegime: 'assujetti', vatNumber: 'FR44732829320' },
    });
    expect(storefront.items).toHaveLength(2);
    expect(storefront.upcomingMarkets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ marketId: 'market-1', date: nextTuesday.date, cancelled: false }),
        expect.objectContaining({ marketId: 'market-1', date: tuesdayOff.date, cancelled: true }),
        expect.objectContaining({ marketId: 'market-2', weekday: 'SAT', cancelled: false }),
      ]),
    );

    expect((await vendor.storefront()).body).toMatchObject({ name: 'Chez Marie', published: true, subdomain: 'chez-marie' });
    const catalogue = await eventually(
      async () => (await vendor.catalogue()).body,
      (body) => body.usualVatBasisPoints === 1000 && body.items?.[1]?.vatBasisPoints === undefined,
    );
    expect(catalogue).toMatchObject({ usualVatBasisPoints: 1000, items: [{ itemId: 'item-1', price: 1400 }, { itemId: 'item-2' }] });
    expect(catalogue.items).toHaveLength(2);
    expect(catalogue.items[1].vatBasisPoints).toBeUndefined();
    const { schedules } = (await vendor.schedules()).body;
    expect(schedules).toEqual([
      expect.objectContaining({ marketId: 'market-1', absences: [{ from: tuesdayOff.date, to: tuesdayOff.date }] }),
      expect.objectContaining({ marketId: 'market-2', scheduleId: 'schedule-2' }),
    ]);
    expect((await vendor.legalIdentity()).body).toEqual({ ...legalIdentity, legalRepresentative: 'Marie Dupont' });

    // She connects Stripe from the vendor app, finishes onboarding at Stripe, and Stripe's
    // notices open her storefront to orders.
    await vendor.startPaymentAccountRegistration({ registrationId: 'registration-1', accountToken: stripe.newAccountToken() }).expect(202);
    const accountId = await stripe.accountOpenedFor(marie.id);
    stripe.completeOnboarding(accountId);
    const takingPayments = await eventually(
      async () => (await visitor.ordering('chez-marie')).body,
      (body) => body.canTakePayments === true,
    );
    expect(takingPayments).toEqual({ canTakePayments: true });

    // A market she sells at today, open all day, Paris time, with today's menu set; a customer
    // checks out and is sent to Stripe's page.
    const today = app.get(Clock).todayInParis().value();
    const weekday = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(`${today}T12:00:00Z`).getUTCDay()];
    await vendor
      .registerSchedule({ scheduleId: 'schedule-3', startDate: today, market: chatenay, days: [{ day: weekday, startTime: '00:00', endTime: '23:59' }], frequency: { weeks: 1 } })
      .expect(201);
    await vendor.setMenu('market-3', today, ['item-1', 'item-2']).expect(200);
    await eventually(
      async () => (await visitor.storefront('chez-marie')).body,
      (body) => body.upcomingMarkets?.some((day: { marketId: string; inProgress: boolean }) => day.marketId === 'market-3' && day.inProgress),
    );
    const checkout = await Visitor.at(app, '203.0.113.7')
      .startCheckout('chez-marie', { marketId: 'market-3', basket: [{ dishId: 'item-1', quantity: 2 }], customerName: 'Léa' });
    expect(checkout.status, JSON.stringify(checkout.body)).toBe(200);
    expect(checkout.body.url).toMatch(new RegExp(`^${stripeUrl}g/pay/cs_`));

    // She pays at Stripe, and Stripe's notice of her held card places the order on Marie's list.
    await new StripeCustomer(stripeUrl, FAKE_STRIPE_KEY, accountId, 'lea@example.test').pays(new Url(checkout.body.url));
    const orders = await eventually(
      async () => (await vendor.todaysOrders('market-3')).body,
      (body) => Array.isArray(body) && body.length > 0,
    );
    expect(orders).toEqual([
      expect.objectContaining({ number: 1, customerName: 'Léa', lines: [{ name: 'Bœuf bourguignon', quantity: 2 }], total: 2800 }),
    ]);
    const { rows } = await postgres.pool.query<{ email: string }>(
      "SELECT payload->>'customerEmail' AS email FROM events WHERE event_type = 'OrderPlaced' AND stream_id = $1",
      [['ordering-order-book', marie.id, 'market-3', today].join('/')],
    );
    expect(rows.map(({ email }) => email)).toEqual([expect.stringMatching(/^enc:v2:/)]);

    // Erased: her key goes, her storefront, mentions légales and subdomain go, and her account closes.
    await ops.erase(marie.id).expect(202);
    const erased = await eventually(() => marie.history(), (events) => typesOf(events).includes('VendorAccountClosed'));

    expect(typesOf(erased)).toEqual([
      'VendorInvited',
      'VendorAccountOpened',
      'VendorSubdomainAssigned',
      'VendorRegistered',
      'VendorLegalIdentityProvided',
      'VendorLegalIdentityProvided',
      'VendorErased',
      'VendorAccountClosed',
    ]);
    expect(erased[0].payload['email']).toBe(SHREDDED);
    expect(erased[2].payload['subdomain']).toBe(SHREDDED);
    expect((await app.get(DataEncryptionKeyStore).findKeysFor([marie.id])).has(marie.id)).toBe(false);
    expect(auth0.users).toEqual([]);
    const gone = await eventually(
      async () => (await visitor.storefront('chez-marie')).status,
      (status) => status === 404,
    );
    expect(gone).toBe(404);
    await vendor.legalIdentity().expect(404);
    await vendor.register().expect(400);

    // Her subdomain is free as soon as the erasure is carried out, for the next vendor to be
    // given: her QR codes lead to theirs (ADR 0065).
    const rose = await ops.inviteVendor('rose@example.com');
    const reassigned = await eventually(
      async () => (await ops.assignSubdomain(rose.id, 'chez-marie')).status,
      (status) => status === 204,
    );
    expect(reassigned).toBe(204);
  });
});

