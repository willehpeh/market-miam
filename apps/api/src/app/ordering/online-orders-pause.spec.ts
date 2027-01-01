import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Instant, StubClock } from '@market-miam/common';
import { bootApiTestApp, fixedClock, testVendor } from '../testing/api-test-app';
import { VendorApi } from '../testing/vendor-api';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { PlannedTuesday, TUESDAY } from '../testing/planned-tuesday';

describe('Pausing today’s online orders over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;

  beforeEach(async () => {
    app = await bootApiTestApp({ clock: fixedClock });
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    await new PlannedTuesday(app, vendor).plan();
  });

  afterEach(async () => {
    await app.close();
  });

  it('pauses online orders for the minutes given, answering 204, the day’s pause answering the instant it ends', async () => {
    await vendor.pauseTodaysOnlineOrders('market-1', 20).expect(204);

    const response = await vendor.todaysOnlineOrdersPause('market-1').expect(200);
    expect(response.body).toEqual({ kind: 'timed', since: fixedClock.now().value(), until: fixedClock.now().plusMinutes(20).value() });
  });

  it('pauses online orders until resumed when given no minutes', async () => {
    await vendor.pauseTodaysOnlineOrders('market-1').expect(204);

    const response = await vendor.todaysOnlineOrdersPause('market-1').expect(200);
    expect(response.body).toEqual({ kind: 'until-resumed', since: fixedClock.now().value() });
  });

  it('pauses online orders to the end of the day, the day’s pause answering the instant its market ends', async () => {
    await vendor.pauseTodaysOnlineOrdersUntilDayEnd('market-1').expect(204);

    const response = await vendor.todaysOnlineOrdersPause('market-1').expect(200);
    expect(response.body).toEqual({ kind: 'timed', since: fixedClock.now().value(), until: `${TUESDAY}T12:30:00.000Z` });
  });

  it('resumes online orders, answering 204, the day’s pause answering none', async () => {
    await vendor.pauseTodaysOnlineOrders('market-1').expect(204);

    await vendor.resumeTodaysOnlineOrders('market-1').expect(204);

    const response = await vendor.todaysOnlineOrdersPause('market-1').expect(200);
    expect(response.body).toEqual({ kind: 'none' });
  });

  it.each([
    ['of no minutes', 0],
    ['with a fraction of a minute', 20.5],
  ])('answers 400 to a pause %s, recording nothing', async (_, minutes) => {
    await vendor.pauseTodaysOnlineOrders('market-1', minutes).expect(400);

    const response = await vendor.todaysOnlineOrdersPause('market-1').expect(200);
    expect(response.body).toEqual({ kind: 'none' });
  });

  it('answers 400 to a pause on a day closed by hand, recording nothing', async () => {
    await vendor.closeDay('market-1', TUESDAY).expect(200);
    await app.get(Subscriptions).drain();

    await vendor.pauseTodaysOnlineOrders('market-1', 20).expect(400);

    const response = await vendor.todaysOnlineOrdersPause('market-1').expect(200);
    expect(response.body).toEqual({ kind: 'none' });
  });

  describe('before the market opens at 7h', () => {
    let early: INestApplication;

    beforeEach(async () => {
      early = await bootApiTestApp({ clock: new StubClock(() => new Instant(`${TUESDAY}T04:30:00.000Z`)) });
      await new PlannedTuesday(early, new VendorApi(early, testVendor.vendorId.value(), testVendor.email.value())).plan();
    });

    afterEach(async () => {
      await early.close();
    });

    it('counts a timed pause from the market’s opening, the day’s pause answering that instant', async () => {
      const lateVendor = new VendorApi(early, testVendor.vendorId.value(), testVendor.email.value());

      await lateVendor.pauseTodaysOnlineOrders('market-1', 15).expect(204);

      const response = await lateVendor.todaysOnlineOrdersPause('market-1').expect(200);
      expect(response.body).toEqual({ kind: 'timed', since: `${TUESDAY}T04:30:00.000Z`, until: `${TUESDAY}T05:15:00.000Z` });
    });
  });
});
