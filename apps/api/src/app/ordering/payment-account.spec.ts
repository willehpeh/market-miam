import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { bootApiTestApp, FAKE_PUBLISHABLE_KEY, fixedClock, testVendor } from '../testing/api-test-app';
import { VendorApi } from '../testing/vendor-api';
import { TuesdayAtBelleville } from './tuesday-at-belleville';

describe('The vendor’s payment account over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let belleville: TuesdayAtBelleville;
  let payments: InMemoryPayments;
  let paymentAccounts: InMemoryPaymentAccounts;

  beforeEach(async () => {
    payments = new InMemoryPayments();
    paymentAccounts = new InMemoryPaymentAccounts();
    app = await bootApiTestApp({ clock: fixedClock, payments, paymentAccounts });
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    belleville = new TuesdayAtBelleville(app, vendor, paymentAccounts, payments);
  });

  afterEach(async () => {
    await app.close();
  });

  it('says the vendor can take payments once their account takes card payments', async () => {
    await belleville.openForOrders();

    const response = await vendor.paymentAccount().expect(200);

    expect(response.body.canTakePayments).toBe(true);
  });

  it('says the vendor’s registration is confirmed once Stripe opens their account', async () => {
    await belleville.openForOrders({ cardPayments: 'restricted' });

    const response = await vendor.paymentAccount().expect(200);

    expect(response.body.registration).toBe('confirmed');
  });

  it('answers whether the account awaits the vendor’s details', async () => {
    await belleville.openForOrders();

    const response = await vendor.paymentAccount().expect(200);

    expect(response.body.awaitingDetails).toBe(false);
  });

  it('hands the vendor’s browser the key it makes account tokens with', async () => {
    const response = await vendor.paymentAccount().expect(200);

    expect(response.body.publishableKey).toBe(FAKE_PUBLISHABLE_KEY);
  });

  it('answers a link to Stripe’s onboarding for the vendor’s opened account, back to the vendor app', async () => {
    const accountId = await belleville.openForOrders({ cardPayments: 'restricted' });

    const response = await vendor.onboardingLink().expect(200);

    expect(paymentAccounts.onboardingAt(response.body.url)).toEqual({
      accountId,
      returnAddress: 'https://vendor.marketmiam.test/dashboard',
      refreshAddress: 'https://vendor.marketmiam.test/dashboard/stripe/suite',
    });
  });

  it('answers a link to the vendor’s payment dashboard', async () => {
    const accountId = await belleville.openForOrders();

    const response = await vendor.dashboardLink().expect(200);

    expect(paymentAccounts.dashboardAt(response.body.url)).toBe(accountId);
  });

  it('refuses as a bad request a link for a vendor with no account', async () => {
    const response = await vendor.onboardingLink().expect(400);

    expect(response.body.message).toContain('no payment account');
  });

  it('refuses as a bad request a dashboard link for a vendor with no account', async () => {
    const response = await vendor.dashboardLink().expect(400);

    expect(response.body.message).toContain('no payment account');
  });
});
