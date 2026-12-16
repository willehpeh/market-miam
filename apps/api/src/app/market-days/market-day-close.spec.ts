import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bootApiTestApp, fixedClock, testVendor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { VendorApi } from '../testing/vendor-api';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { BellevilleTuesday, TUESDAY, tuesdays } from '../testing/belleville-tuesday';

const NEXT_TUESDAY = '2026-06-30';

describe('Closing the stand over HTTP', () => {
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

  async function marketEndedAtNine(): Promise<void> {
    await vendor.registerSchedule({ ...tuesdays, days: [{ day: 'TUE', startTime: '06:00', endTime: '09:00' }] }).expect(201);
    await drain();
  }

  const upcomingClosed = async () => {
    const response = await vendor.upcomingMarketDays().expect(200);
    return response.body.marketDays[0].closed;
  };

  it("closes the stand, serving it on the day's occurrence", async () => {
    await tuesday.plan();

    await vendor.closeDay('market-1', TUESDAY).expect(200);
    await drain();

    expect(await upcomingClosed()).toBe(true);
  });

  it('answers a retried close with 200, recording it once', async () => {
    await tuesday.plan();

    await vendor.closeDay('market-1', TUESDAY).expect(200);
    await vendor.closeDay('market-1', TUESDAY).expect(200);

    expect(await new EventLog(app).ofType('MarketDayClosed')).toHaveLength(1);
  });

  it('reopens the stand', async () => {
    await tuesday.plan();
    await vendor.closeDay('market-1', TUESDAY).expect(200);

    await vendor.reopenDay('market-1', TUESDAY).expect(200);
    await drain();

    expect(await upcomingClosed()).toBe(false);
  });

  it('rejects a day that is not today as a bad request', async () => {
    await tuesday.plan();

    await vendor.closeDay('market-1', NEXT_TUESDAY).expect(400);
  });

  it('rejects reopening a market that has ended as a bad request', async () => {
    await marketEndedAtNine();
    await vendor.closeDay('market-1', TUESDAY).expect(200);

    await vendor.reopenDay('market-1', TUESDAY).expect(400);
  });

  it('serves a closed day back after its market has ended', async () => {
    await marketEndedAtNine();
    await vendor.closeDay('market-1', TUESDAY).expect(200);
    await drain();

    const response = await vendor.marketDay('market-1', TUESDAY).expect(200);
    expect(response.body).toMatchObject({ date: TUESDAY, closed: true, phase: 'over' });
  });

  it('404s for a day the vendor has no market scheduled on', async () => {
    await tuesday.plan();

    await vendor.marketDay('market-1', '2026-07-01').expect(404);
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer()).put(`/market-days/market-1/${TUESDAY}/closed`).send({ closed: true }).expect(401);
    await request(app.getHttpServer()).get(`/market-days/market-1/${TUESDAY}`).expect(401);
  });
});
