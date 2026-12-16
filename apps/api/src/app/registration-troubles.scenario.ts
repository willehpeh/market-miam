import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { PostgresHarness, startPostgres } from '@market-miam/testing';
import { Clock } from '@market-miam/common';
import { bootProductionApp } from './testing/api-production-app';
import { eventually } from './testing/api-postgres-app';
import { FakeAuth0 } from './testing/fake-auth0';
import { FakeClock } from './testing/fake-clock';
import { FakeStripe } from './testing/fake-stripe';
import { PublishedVendor } from './testing/published-vendor';
import { StripeDelivery } from './testing/stripe-delivery';
import { PAYMENTS_EVENT_DESTINATION } from './testing/stripe-events';
import { SweepsByHand } from './testing/sweeps-by-hand';
import { VendorTakingOrders } from './testing/vendor-taking-orders';
import { Visitor } from './testing/visitor';

const MONDAY = '2026-12-21';

const newcomer = (name: string, subdomain: string) => ({
  email: `${subdomain}@example.com`,
  subdomain,
  name,
  schedule: { scheduleId: 'thursdays', startDate: MONDAY, market: { id: 'market-3', name: 'Marché de Châtenay', codePostal: '92290', town: 'Châtenay-Malabry' }, days: [{ day: 'THU', startTime: '08:00', endTime: '13:00' }], frequency: { weeks: 1 } },
  dishes: [{ itemId: 'soupe', name: 'Soupe du jour', description: 'De saison', price: 600, allergens: [] }],
});

describe('A registration’s troubles', () => {
  let postgres: PostgresHarness;
  let auth0: FakeAuth0;
  let stripe: FakeStripe;
  let app: INestApplication;
  let ana: VendorTakingOrders;

  beforeAll(async () => {
    postgres = await startPostgres();
    auth0 = new FakeAuth0();
    stripe = new FakeStripe();
    const stripeUrl = await stripe.start();
    stripe.holdsEventDestination(PAYMENTS_EVENT_DESTINATION);
    app = await bootProductionApp({
      connectionString: postgres.connectionString,
      auth0Issuer: await auth0.start(),
      stripeUrl,
      clock: new FakeClock(`${MONDAY}T09:00:00.000Z`),
      sweeps: new SweepsByHand(),
    });
    stripe.notifies(new StripeDelivery(`${await app.getUrl()}/`, app.get(Clock)));
  });

  afterAll(async () => {
    await app?.close();
    await auth0?.stop();
    await stripe?.stop();
    await postgres?.stop();
  });

  it('fails a registration Stripe refuses, then connects the one retried with a new token', async () => {
    const vendor = await PublishedVendor.publish(app, newcomer('Chez Ana', 'chez-ana'));
    const expired = stripe.newAccountToken();
    stripe.expireToken(expired);

    await vendor.api.startPaymentAccountRegistration({ registrationId: 'registration-1', accountToken: expired }).expect(202);

    const failed = await eventually(async () => (await vendor.api.paymentAccount()).body, (account) => account.registration === 'failed');
    expect(failed).toMatchObject({ canTakePayments: false, registration: 'failed' });
    ana = await vendor.connectStripe(stripe, 'registration-2');
    expect((await new Visitor(app).ordering(vendor.subdomain)).body).toEqual({ canTakePayments: true });
  });

  it('shows the vendor’s payment account awaiting details once Stripe asks for information by a date', async () => {
    stripe.askForInformationBy(ana.accountId, '2027-01-04T00:00:00.000Z');

    const account = await eventually(async () => (await ana.api.paymentAccount()).body, (body) => body.awaitingDetails === true);
    expect(account).toMatchObject({ registration: 'confirmed', awaitingDetails: true });
  });
});
