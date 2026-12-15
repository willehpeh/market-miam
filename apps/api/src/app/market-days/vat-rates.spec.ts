import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { bootApiTestApp, testVendor } from '../testing/api-test-app';
import { VendorApi } from '../testing/vendor-api';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { legalIdentity } from '../ordering/open-for-orders';

const dish = (itemId: string, name: string) => ({ itemId, name, description: '', price: 500, allergens: [] });

describe('VAT rates over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;

  beforeEach(async () => {
    app = await bootApiTestApp();
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    await vendor.register().expect(201);
    await vendor.provideLegalIdentity(legalIdentity('assujetti')).expect(200);
    await vendor.addItem(dish('curry', 'Curry de légumes')).expect(201);
    await vendor.addItem(dish('chai', 'Chaï maison')).expect(201);
  });

  afterEach(async () => {
    await app.close();
  });

  it('lists the usual rate with the catalogue, and the rate of each dish that differs from it', async () => {
    await vendor.setVatRates({ usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000 } }).expect(200);
    await app.get(Subscriptions).drain();

    const { body } = await vendor.catalogue().expect(200);

    expect(body).toMatchObject({ usualVatBasisPoints: 550, items: [{ itemId: 'curry' }, { itemId: 'chai', vatBasisPoints: 1000 }] });
  });

  it('answers 400 to rates from a vendor under the franchise en base', async () => {
    await vendor.provideLegalIdentity(legalIdentity('franchise')).expect(200);

    await vendor.setVatRates({ usualVatBasisPoints: 550, dishVatBasisPoints: {} }).expect(400);
  });
});
