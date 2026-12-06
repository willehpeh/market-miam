import { afterEach, beforeEach, describe, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { bootApiTestApp, fixedClock, testVendor } from '../testing/api-test-app';
import { VendorApi } from '../testing/vendor-api';
import { connectPaymentAccount } from './an-order-held-today';

describe('The vendor’s payment account over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;

  beforeEach(async () => {
    app = await bootApiTestApp({ clock: fixedClock });
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
  });

  afterEach(async () => {
    await app.close();
  });

  it('says the vendor can take payments once their account takes card payments', async () => {
    await connectPaymentAccount(app, vendor);

    await vendor.paymentAccount().expect(200, { canTakePayments: true });
  });
});
