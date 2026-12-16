import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Subject } from 'rxjs';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { apiTestModule, FIXED_NOW, startApp, testVendor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { FakeClock } from '../testing/fake-clock';
import { VendorApi } from '../testing/vendor-api';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { TUESDAY } from '../testing/planned-tuesday';
import { TuesdayAtBelleville } from './tuesday-at-belleville';
import { UNCOLLECTED_ORDERS_SWEEP_TICKS } from './uncollected-orders-sweep';

const AFTER_THE_DAYS_END = '2026-06-23T12:31:00.000Z';

describe('The day’s end', () => {
  let app: INestApplication;
  let sweepTicks: Subject<void>;
  let clock: FakeClock;
  let vendor: VendorApi;
  let payments: InMemoryPayments;
  let accountId: string;

  beforeEach(async () => {
    clock = new FakeClock(FIXED_NOW);
    sweepTicks = new Subject<void>();
    payments = new InMemoryPayments();
    const paymentAccounts = new InMemoryPaymentAccounts();
    app = await startApp(
      apiTestModule({ clock, payments, paymentAccounts }).overrideProvider(UNCOLLECTED_ORDERS_SWEEP_TICKS).useValue(sweepTicks),
    );
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    ({ accountId } = await new TuesdayAtBelleville(app, vendor, paymentAccounts, payments).payAnOrder());
    await app.get(Subscriptions).drain();
  });

  afterEach(async () => {
    await app.close();
  });

  it('records a paid order not collected by the day’s end as not collected on the first sweep after it', async () => {
    clock.moveTo(AFTER_THE_DAYS_END);

    sweepTicks.next();
    await app.get(Subscriptions).drain();

    expect(await new EventLog(app).ofType('OrderNotCollected')).toEqual([
      expect.objectContaining({
        payload: { vendorId: 'acme-bakery', marketId: 'market-1', date: TUESDAY, orderId: 'order-1', notCollectedAt: AFTER_THE_DAYS_END },
      }),
    ]);
  });

  it('forfeits a paid order on a day closed by hand and not reopened at the day’s end, its payment refunded', async () => {
    await vendor.closeDay('market-1', TUESDAY).expect(200);
    await app.get(Subscriptions).drain();
    clock.moveTo(AFTER_THE_DAYS_END);

    sweepTicks.next();
    await app.get(Subscriptions).drain();

    expect(await new EventLog(app).ofType('OrderForfeitedByVendor')).toEqual([
      expect.objectContaining({ payload: expect.objectContaining({ orderId: 'order-1', forfeitedAt: AFTER_THE_DAYS_END }) }),
    ]);
    expect(payments.refundedPayments()).toEqual([{ accountId, paymentId: 'pi_test_1' }]);
  });
});
