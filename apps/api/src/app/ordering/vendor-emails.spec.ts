import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments, InMemoryVendorEmails } from '@market-miam/ordering';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { apiTestModule, FIXED_NOW, startApp, testVendor } from '../testing/api-test-app';
import { FakeClock } from '../testing/fake-clock';
import { TUESDAY } from '../testing/planned-tuesday';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { TuesdayAtBelleville } from './tuesday-at-belleville';

describe('Emailing vendors', () => {
  let app: INestApplication;
  let emails: InMemoryVendorEmails;
  let belleville: TuesdayAtBelleville;

  beforeEach(async () => {
    const payments = new InMemoryPayments();
    const paymentAccounts = new InMemoryPaymentAccounts();
    emails = new InMemoryVendorEmails();
    app = await startApp(apiTestModule({ clock: new FakeClock(FIXED_NOW), payments, paymentAccounts, vendorEmails: emails }));
    const vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    belleville = new TuesdayAtBelleville(app, vendor, paymentAccounts, payments);
  });

  afterEach(async () => {
    await app.close();
  });

  it('emails the vendor of an order placed that it is to answer, on that market day’s live screen', async () => {
    const accountId = await belleville.holdAnOrder();

    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await app.get(Subscriptions).drain();

    expect(emails.sent()).toEqual([
      expect.objectContaining({
        vendorId: testVendor.vendorId.value(),
        orderId: 'order-1',
        liveScreen: `https://vendor.marketmiam.test/dashboard/market/market-1/${TUESDAY}`,
      }),
    ]);
  });
});
