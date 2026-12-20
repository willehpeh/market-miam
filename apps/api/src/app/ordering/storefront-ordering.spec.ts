import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { bootApiTestApp, fixedClock, testVendor } from '../testing/api-test-app';
import { VendorApi } from '../testing/vendor-api';
import { Visitor } from '../testing/visitor';
import { TuesdayAtBelleville } from './tuesday-at-belleville';

describe('Asking over HTTP whether the vendor publishing a storefront can take payments', () => {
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

  it('answers that the vendor publishing at the subdomain can take payments once their account takes card payments', async () => {
    await belleville.openForOrders();

    const response = await new Visitor(app).ordering('acme').expect(200);

    expect(response.body).toEqual({ canTakePayments: true });
  });

  it('answers today’s pause at the market asked for, beside whether the vendor can take payments', async () => {
    await belleville.openForOrders();
    await belleville.planTuesday();
    await vendor.pauseTodaysOnlineOrders('market-1').expect(204);

    const response = await new Visitor(app).ordering('acme', 'market-1').expect(200);

    expect(response.body).toEqual({ canTakePayments: true, pause: { kind: 'until-resumed' } });
  });

  it('answers 404 where no storefront is published at the subdomain', async () => {
    await new Visitor(app).ordering('nobody').expect(404);
  });
});
