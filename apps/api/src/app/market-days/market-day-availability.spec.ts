import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bootApiTestApp, fixedClock, testVendor } from '../testing/api-test-app';
import { VendorApi } from '../testing/vendor-api';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { BellevilleTuesday, bourguignon, pizza, TUESDAY } from '../testing/belleville-tuesday';

const NEXT_TUESDAY = '2026-06-30';

describe("Changing a dish's or a variant's availability over HTTP", () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let tuesday: BellevilleTuesday;

  beforeEach(async () => {
    app = await bootApiTestApp({ clock: fixedClock });
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    tuesday = new BellevilleTuesday(app, vendor);
  });

  afterEach(async () => {
    await app.close();
  });

  const drain = () => app.get(Subscriptions).drain();

  const upcomingSoldOut = async () => {
    const response = await vendor.upcomingMarketDays().expect(200);
    return response.body.marketDays[0].soldOutItemIds;
  };

  it("marks an item sold out, serving it in the day's soldOutItemIds", async () => {
    await tuesday.plan();

    await vendor.markSoldOut('market-1', TUESDAY, bourguignon.itemId).expect(200);
    await drain();

    expect(await upcomingSoldOut()).toEqual([bourguignon.itemId]);
  });

  it('marks the item available again', async () => {
    await tuesday.plan();
    await vendor.markSoldOut('market-1', TUESDAY, bourguignon.itemId).expect(200);

    await vendor.markAvailable('market-1', TUESDAY, bourguignon.itemId).expect(200);
    await drain();

    expect(await upcomingSoldOut()).toEqual([]);
  });

  it('answers a retried mark with 200, recording it once', async () => {
    await tuesday.plan();

    await vendor.markSoldOut('market-1', TUESDAY, bourguignon.itemId).expect(200);
    await vendor.markSoldOut('market-1', TUESDAY, bourguignon.itemId).expect(200);
    await drain();

    expect(await upcomingSoldOut()).toEqual([bourguignon.itemId]);
  });

  it('rejects a day that is not today as a bad request', async () => {
    await tuesday.plan();

    await vendor.markSoldOut('market-1', NEXT_TUESDAY, bourguignon.itemId).expect(400);
  });

  it("rejects an item that is not on today's menu as a bad request", async () => {
    await tuesday.plan();

    await vendor.markSoldOut('market-1', TUESDAY, 'never-planned').expect(400);
  });

  it('marks a variant sold out, answering 200, the day answering it in soldOutVariantIds', async () => {
    await tuesday.plan();

    await vendor.markVariantSoldOut('market-1', TUESDAY, pizza.itemId, 'Pepperoni').expect(200);
    await drain();

    const response = await vendor.marketDay('market-1', TUESDAY).expect(200);
    expect(response.body.soldOutVariantIds).toEqual({ [pizza.itemId]: ['Pepperoni'] });
  });

  it('marks the variant available again, answering 200, the day answering none', async () => {
    await tuesday.plan();
    await vendor.markVariantSoldOut('market-1', TUESDAY, pizza.itemId, 'Pepperoni').expect(200);

    await vendor.markVariantAvailable('market-1', TUESDAY, pizza.itemId, 'Pepperoni').expect(200);
    await drain();

    const response = await vendor.marketDay('market-1', TUESDAY).expect(200);
    expect(response.body.soldOutVariantIds).toEqual({ [pizza.itemId]: [] });
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .put(`/market-days/market-1/${TUESDAY}/items/${bourguignon.itemId}/availability`)
      .send({ soldOut: true })
      .expect(401);
  });
});
