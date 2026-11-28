import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts } from '@market-miam/ordering';
import { bootApiTestApp, testVendor } from '../testing/api-test-app';
import { VendorApi } from '../testing/vendor-api';
import { Visitor } from '../testing/visitor';
import { openForOrders } from './open-for-orders';

describe('Asking over HTTP whether the vendor publishing a storefront can take payments', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let paymentAccounts: InMemoryPaymentAccounts;

  beforeEach(async () => {
    paymentAccounts = new InMemoryPaymentAccounts();
    app = await bootApiTestApp({ paymentAccounts });
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
  });

  afterEach(async () => {
    await app.close();
  });

  it('answers that the vendor publishing at the subdomain can take payments once their account takes card payments', async () => {
    await openForOrders(app, vendor, paymentAccounts);

    const response = await new Visitor(app).ordering('acme').expect(200);

    expect(response.body).toEqual({ canTakePayments: true });
  });

  it('answers 404 where no storefront is published at the subdomain', async () => {
    await new Visitor(app).ordering('nobody').expect(404);
  });
});
