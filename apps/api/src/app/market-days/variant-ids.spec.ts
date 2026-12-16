import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { bootApiTestApp, testVendor } from '../testing/api-test-app';
import { VendorApi } from '../testing/vendor-api';
import { Subscriptions } from '../event-sourcing/subscriptions';

const pizza = {
  itemId: 'item-2',
  name: 'Pizza',
  description: 'Au feu de bois',
  allergens: [],
  variants: [
    { id: 'variant-margherita', name: 'Margherita', description: '', price: 900 },
    { id: 'variant-pepperoni', name: 'Pepperoni', description: 'épicée', price: 1200 },
  ],
};

describe('A variant’s ID over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;

  beforeEach(async () => {
    app = await bootApiTestApp();
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
  });

  afterEach(async () => {
    await app.close();
  });

  it('lists each variant under the ID sent, a revision renaming one keeping it', async () => {
    await vendor.addItem(pizza).expect(201);
    const { itemId, ...revision } = pizza;
    await vendor.reviseItem(itemId, {
      ...revision,
      variants: [pizza.variants[0], { ...pizza.variants[1], name: 'Diavola' }],
    }).expect(200);
    await app.get(Subscriptions).drain();

    const response = await vendor.catalogue().expect(200);
    expect(response.body.items[0].variants).toEqual([
      { id: 'variant-margherita', name: 'Margherita', description: '', price: 900 },
      { id: 'variant-pepperoni', name: 'Diavola', description: 'épicée', price: 1200 },
    ]);
  });
});
