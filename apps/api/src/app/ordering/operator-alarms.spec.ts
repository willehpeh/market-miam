import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryOperatorEmails, InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { apiTestModule, FIXED_NOW, fixedClock, startApp, testVendor } from '../testing/api-test-app';
import { OperatorApi } from '../testing/operator-api';
import { TUESDAY } from '../testing/planned-tuesday';
import { VendorApi } from '../testing/vendor-api';
import { TuesdayAtBelleville } from './tuesday-at-belleville';

describe('The operator’s alarms over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let belleville: TuesdayAtBelleville;
  let emails: InMemoryOperatorEmails;

  beforeEach(async () => {
    const payments = new InMemoryPayments();
    const paymentAccounts = new InMemoryPaymentAccounts();
    emails = new InMemoryOperatorEmails();
    app = await startApp(apiTestModule({ clock: fixedClock, payments, paymentAccounts, operatorEmails: emails }));
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    belleville = new TuesdayAtBelleville(app, vendor, paymentAccounts, payments);
  });

  afterEach(async () => {
    await app.close();
  });

  it('emails the operator of a vendor’s eighth wrong code of the day, and lists the alarm with its stall and market', async () => {
    await belleville.openForOrders();
    await belleville.planTuesday();

    for (let entry = 0; entry < 8; entry++) {
      await vendor.enterCode('market-1', '123456').expect(200);
    }
    await app.get(Subscriptions).drain();

    expect(emails.sent()).toEqual([{ vendorId: testVendor.vendorId.value(), marketId: 'market-1', date: TUESDAY, trippedAt: FIXED_NOW }]);
    await new OperatorApi(app).alarms().expect(200, [
      { kind: 'wrong-codes', vendorId: testVendor.vendorId.value(), marketId: 'market-1', subdomain: 'acme', stall: '', market: 'Marché de Belleville', date: TUESDAY, raisedAt: FIXED_NOW },
    ]);
  });
});
