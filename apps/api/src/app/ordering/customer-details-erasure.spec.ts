import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Subject } from 'rxjs';
import { Clock, Instant, StubClock } from '@market-miam/common';
import { SHREDDED } from '@market-miam/event-sourcing';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { apiTestModule, FIXED_NOW, startApp, testVendor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { holdAnOrderToday } from './an-order-held-today';
import { CUSTOMER_DETAILS_SWEEP_TICKS } from './customer-details-sweep';

describe('Erasing the day’s customer details', () => {
  let app: INestApplication;
  let now: string;
  let sweepTicks: Subject<void>;
  const clock: Clock = new StubClock(() => new Instant(now));

  const sweepAt = (instant: string) => {
    now = instant;
    sweepTicks.next();
  };

  const customerEmail = async (): Promise<unknown> => (await new EventLog(app).ofType('OrderPlaced'))[0].payload['customerEmail'];

  beforeEach(async () => {
    now = FIXED_NOW;
    sweepTicks = new Subject<void>();
    const payments = new InMemoryPayments();
    const paymentAccounts = new InMemoryPaymentAccounts();
    app = await startApp(
      apiTestModule({ clock, payments, paymentAccounts }).overrideProvider(CUSTOMER_DETAILS_SWEEP_TICKS).useValue(sweepTicks),
    );
    const vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    const accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
  });

  afterEach(async () => {
    await app.close();
  });

  it('erases the customer’s email at midnight, Paris time, at the end of the market day', async () => {
    sweepAt('2026-06-23T22:00:00.000Z');

    expect(await customerEmail()).toBe(SHREDDED);
  });
});
