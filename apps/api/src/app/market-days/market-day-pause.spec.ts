import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { bootApiTestApp, fixedClock, testVendor } from '../testing/api-test-app';
import { VendorApi } from '../testing/vendor-api';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { BellevilleTuesday, TUESDAY } from '../testing/belleville-tuesday';

describe('Pausing online orders over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;

  beforeEach(async () => {
    app = await bootApiTestApp({ clock: fixedClock });
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    await new BellevilleTuesday(app, vendor).plan();
  });

  afterEach(async () => {
    await app.close();
  });

  const drain = () => app.get(Subscriptions).drain();

  it.each([
    ['for the minutes given', 20, { until: '11:20' }],
    ['until resumed', undefined, {}],
  ])('pauses online orders %s, answering 204, the day answering its pause', async (_, minutes, pause) => {
    await vendor.pauseOnlineOrders('market-1', TUESDAY, minutes).expect(204);
    await drain();

    const response = await vendor.marketDay('market-1', TUESDAY).expect(200);
    expect(response.body.pause).toEqual(pause);
  });

  it('resumes online orders, answering 204, the day answering no pause', async () => {
    await vendor.pauseOnlineOrders('market-1', TUESDAY).expect(204);

    await vendor.resumeOnlineOrders('market-1', TUESDAY).expect(204);
    await drain();

    const response = await vendor.marketDay('market-1', TUESDAY).expect(200);
    expect(response.body.pause).toBeUndefined();
  });

  it.each([
    ['of no minutes', 0],
    ['holding a fraction of a minute', 20.5],
  ])('answers 400 to a pause %s, recording nothing', async (_, minutes) => {
    await vendor.pauseOnlineOrders('market-1', TUESDAY, minutes).expect(400);
    await drain();

    const response = await vendor.marketDay('market-1', TUESDAY).expect(200);
    expect(response.body.pause).toBeUndefined();
  });
});
