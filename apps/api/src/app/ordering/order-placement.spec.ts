import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { bootApiTestApp, FIXED_NOW, fixedClock, testVendor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { STRIPE_ACCOUNTS_SIGNING_SECRET, StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { acceptedTermsOfSale, customerEmail, lines, TuesdayAtBelleville } from './tuesday-at-belleville';
import { TUESDAY } from '../testing/belleville-tuesday';

describe('Placing an order over HTTP', () => {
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

  it('places the order whose card Stripe holds on the vendor’s account', async () => {
    const accountId = await belleville.holdAnOrder();

    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);

    expect(await new EventLog(app).ofType('OrderPlaced')).toEqual([
      expect.objectContaining({
        payload: {
          vendorId: 'acme-bakery',
          orderId: 'order-1',
          marketId: 'market-1',
          date: TUESDAY,
          lines,
          number: 1,
          paymentId: 'pi_test_1',
          accountId,
          acceptedTermsOfSale,
          customerEmail,
          placedAt: FIXED_NOW,
          answerBy: '2026-06-23T09:10:00.000Z',
        },
      }),
    ]);
  });

  it('refuses an event signed with the accounts destination’s secret, recording nothing', async () => {
    const accountId = await belleville.holdAnOrder();

    await new StripeEvents(app, STRIPE_ACCOUNTS_SIGNING_SECRET).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(400);

    expect(await new EventLog(app).ofType('OrderPlaced')).toEqual([]);
  });

  it.each([
    ['no account in its context', { context: undefined }],
    ['no checkout in its related object', { related_object: undefined }],
    ['a type the payments route doesn’t handle', { type: 'v1.checkout.session.expired' }],
  ])('refuses an event with %s, recording nothing', async (_, changes) => {
    const accountId = await belleville.holdAnOrder();

    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId, changes).expect(400);

    expect(await new EventLog(app).ofType('OrderPlaced')).toEqual([]);
  });
});
