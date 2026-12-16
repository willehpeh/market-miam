import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { EventStore } from '@market-miam/event-sourcing';
import { eventually } from './testing/api-postgres-app';
import { FakeClock } from './testing/fake-clock';
import { FakeStripe } from './testing/fake-stripe';
import { OperatorApi } from './testing/operator-api';
import { PublishedVendor } from './testing/published-vendor';
import { Production } from './testing/production';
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
  let production: Production;
  let stripe: FakeStripe;
  let app: INestApplication;
  let ana: VendorTakingOrders;

  beforeAll(async () => {
    production = await Production.boot({ clock: new FakeClock(`${MONDAY}T09:00:00.000Z`), sweeps: new SweepsByHand() });
    ({ app, stripe } = production);
  });

  afterAll(async () => {
    await production?.stop();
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

  it('fails the registration of a vendor erased while Stripe is unreachable, and connects the one waiting behind it', async () => {
    const [bea, carl] = await Promise.all([PublishedVendor.publish(app, newcomer('Chez Béa', 'chez-bea')), PublishedVendor.publish(app, newcomer('Chez Carl', 'chez-carl'))]);
    stripe.goUnreachable();
    await bea.api.startPaymentAccountRegistration({ registrationId: 'registration-bea', accountToken: stripe.newAccountToken() }).expect(202);
    await carl.api.startPaymentAccountRegistration({ registrationId: 'registration-carl', accountToken: stripe.newAccountToken() }).expect(202);

    await new OperatorApi(app).erase(bea.id).expect(202);
    expect(await eventually(async () => (await new Visitor(app).storefront(bea.subdomain)).status, (status) => status === 404)).toBe(404);
    stripe.comeBack();

    const merchant = await eventually(
      async () => (await app.get(EventStore).load(`ordering-merchant-${bea.id}`)).map(({ type }) => type),
      (types) => types.includes('PaymentAccountRegistrationFailed'),
    );
    expect(merchant).toEqual(['PaymentAccountRegistrationStarted', 'PaymentAccountRegistrationFailed']);
    const carlsAccount = await stripe.accountOpenedFor(carl.id);
    stripe.completeOnboarding(carlsAccount);
    expect(await eventually(async () => (await new Visitor(app).ordering(carl.subdomain)).body, (body) => body.canTakePayments === true)).toEqual({ canTakePayments: true });
    expect(stripe.accounts.filter(({ metadata }) => metadata['vendorId'] === bea.id)).toEqual([]);
  });
});
