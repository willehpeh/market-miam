import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Response } from 'supertest';
import { INestApplication } from '@nestjs/common';
import { Clock, Url } from '@market-miam/common';
import { PostgresHarness } from '@market-miam/testing';
import { DataEncryptionKeyStore, SHREDDED, StoredEvent, KeyName, KeyShreddedError } from '@market-miam/event-sourcing';
import { eventually } from './testing/api-postgres-app';
import { FakeAuth0 } from './testing/fake-auth0';
import { FakeClock } from './testing/fake-clock';
import { FAKE_STRIPE_KEY, FakeStripe } from './testing/fake-stripe';
import { Production } from './testing/production';
import { SweepTime } from './testing/sweep-time';
import { StripeCustomer } from './testing/stripe-customer';
import { OperatorApi } from './testing/operator-api';
import { VendorApi } from './testing/vendor-api';
import { VendorOnRecord } from './testing/vendor-on-record';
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
  vatNumber: 'FR44732829320',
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
  let production: Production;
  let postgres: PostgresHarness;
  let auth0: FakeAuth0;
  let stripe: FakeStripe;
  let app: INestApplication;
  let stripeUrl: string;
  let ops: OperatorApi;
  let visitor: Visitor;
  let marie: VendorOnRecord;
  let vendor: VendorApi;
  let nextTuesday: MarketDay;
  let tuesdayOff: MarketDay;
  let accountId: string;
  let today: string;
  let checkout: Response;

  beforeAll(async () => {
    production = await Production.boot({ clock: new FakeClock('2026-12-16T09:00:00.000Z'), sweepTime: new SweepTime() });
    ({ app, postgres, auth0, stripe, stripeUrl } = production);
    ops = new OperatorApi(app);
    visitor = new Visitor(app);
  });

  afterAll(async () => {
    await production?.stop();
  });

  it('invites her, opening her account in Auth0', async () => {
    marie = await ops.inviteVendor(MARIE);
    const opened = await eventually(() => marie.history(), (events) => typesOf(events).includes('VendorAccountOpened'));
    expect(typesOf(opened)).toEqual(['VendorInvited', 'VendorAccountOpened']);
    expect(auth0.users).toEqual([{ connection: 'email', email: MARIE, app_metadata: { vendorId: marie.id } }]);
  });

  it('gives her a subdomain, reserved until her first sign-in', async () => {
    await ops.assignSubdomain(marie.id, 'chez-marie').expect(204);
    expect(typesOf(await marie.history())).toEqual(['VendorInvited', 'VendorAccountOpened', 'VendorSubdomainAssigned']);
  });

  it('registers her at her first sign-in, opening her storefront', async () => {
    vendor = new VendorApi(app, marie.id, MARIE);
    await vendor.register().expect(201);
    await eventually(
      async () => (await vendor.storefront()).status,
      (status) => status === 200,
    );
  });

  it('sees her through her first weeks’ mistakes and changes, refusing to publish until her mentions légales are in', async () => {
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
  });

  it('publishes her storefront, taking no orders until she can take payments', async () => {
    const ordering = await eventually(
      async () => await visitor.ordering('chez-marie'),
      (response) => response.status !== 404,
    );
    expect(ordering.status).toBe(200);
    expect(ordering.body).toEqual({ canTakePayments: false });
  });

  it('keeps her storefront, catalogue and schedules current as her VAT rates, mentions légales and a Tuesday off change', async () => {
    await vendor.setVatRates({ usualVatBasisPoints: 1000, dishVatBasisPoints: { 'item-2': 2000 } }).expect(200);
    await vendor.setVatRates({ usualVatBasisPoints: 1000, dishVatBasisPoints: {} }).expect(200);
    await vendor.provideLegalIdentity({ ...legalIdentity, legalRepresentative: 'Marie Dupont' }).expect(200);
    const { marketDays } = await eventually(
      async () => (await vendor.upcomingMarketDays()).body,
      (body) => body.marketDays?.some((day: MarketDay) => day.marketId === 'market-2'),
    );
    [nextTuesday, tuesdayOff] = marketDays.filter((day: MarketDay) => day.marketId === 'market-1');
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
  });

  it('opens her storefront to orders once Stripe has onboarded her', async () => {
    await vendor.startPaymentAccountRegistration({ registrationId: 'registration-1', accountToken: stripe.newAccountToken() }).expect(202);
    accountId = await stripe.accountOpenedFor(marie.id);
    stripe.completeOnboarding(accountId);
    const takingPayments = await eventually(
      async () => (await visitor.ordering('chez-marie')).body,
      (body) => body.canTakePayments === true,
    );
    expect(takingPayments).toEqual({ canTakePayments: true });
  });

  it('sends a customer checking out at today’s market to Stripe’s page', async () => {
    today = app.get(Clock).todayInParis().value();
    const weekday = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(`${today}T12:00:00Z`).getUTCDay()];
    await vendor
      .registerSchedule({ scheduleId: 'schedule-3', startDate: today, market: chatenay, days: [{ day: weekday, startTime: '00:00', endTime: '23:59' }], frequency: { weeks: 1 } })
      .expect(201);
    await vendor.setMenu('market-3', today, ['item-1', 'item-2']).expect(200);
    await eventually(
      async () => (await visitor.storefront('chez-marie')).body,
      (body) => body.upcomingMarkets?.some((day: { marketId: string; inProgress: boolean }) => day.marketId === 'market-3' && day.inProgress),
    );
    checkout = await Visitor.at(app, '203.0.113.7')
      .startCheckout('chez-marie', { marketId: 'market-3', basket: [{ dishId: 'item-1', quantity: 2 }], customerName: 'Léa' });
    expect(checkout.status, JSON.stringify(checkout.body)).toBe(200);
    expect(checkout.body.url).toMatch(new RegExp(`^${stripeUrl}g/pay/cs_`));
  });

  it('places the paid order on her list, the customer’s email encrypted', async () => {
    await new StripeCustomer(stripeUrl, FAKE_STRIPE_KEY, accountId, 'lea@example.test').pays(new Url(checkout.body.url));
    const orders = await eventually(
      async () => (await vendor.todaysOrders('market-3')).body,
      (body) => Array.isArray(body) && body.length > 0,
    );
    expect(orders).toEqual([
      expect.objectContaining({ number: 1, customerName: 'Léa', lines: [{ name: 'Bœuf bourguignon', quantity: 2, dishId: 'item-1' }], total: 2800 }),
    ]);
    const { rows } = await postgres.pool.query<{ email: string }>(
      "SELECT payload->>'customerEmail' AS email FROM events WHERE event_type = 'OrderPlaced' AND stream_id = $1",
      [['ordering-order-book', marie.id, 'market-3', today].join('/')],
    );
    expect(rows.map(({ email }) => email)).toEqual([expect.stringMatching(/^enc:v2:/)]);
  });

  it('erases her: her key, storefront, mentions légales and account go', async () => {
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
    await expect(app.get(DataEncryptionKeyStore).getOrCreateKeyFor(new KeyName(marie.id))).rejects.toThrow(KeyShreddedError);
    expect(auth0.users).toEqual([]);
    const gone = await eventually(
      async () => (await visitor.storefront('chez-marie')).status,
      (status) => status === 404,
    );
    expect(gone).toBe(404);
    await vendor.legalIdentity().expect(404);
    await vendor.register().expect(400);
  });

  it('frees her subdomain for the next vendor', async () => {
    const rose = await ops.inviteVendor('rose@example.com');
    const reassigned = await eventually(
      async () => (await ops.assignSubdomain(rose.id, 'chez-marie')).status,
      (status) => status === 204,
    );
    expect(reassigned).toBe(204);
  });
});
