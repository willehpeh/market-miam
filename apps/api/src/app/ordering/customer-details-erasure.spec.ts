import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Subject } from 'rxjs';
import { SHREDDED } from '@market-miam/event-sourcing';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { apiTestModule, FIXED_NOW, startApp, testVendor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { FakeClock } from '../testing/fake-clock';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { CUSTOMER_DETAILS_SWEEP_TICKS } from './customer-details-sweep';
import { TuesdayAtBelleville } from './tuesday-at-belleville';

describe('Erasing the day’s customer details', () => {
  let app: INestApplication;
  let sweepTicks: Subject<void>;
  let clock: FakeClock;

  const customerEmail = async (): Promise<unknown> => (await new EventLog(app).ofType('OrderPlaced'))[0].payload['customerEmail'];

  beforeEach(async () => {
    clock = new FakeClock(FIXED_NOW);
    sweepTicks = new Subject<void>();
    const payments = new InMemoryPayments();
    const paymentAccounts = new InMemoryPaymentAccounts();
    app = await startApp(
      apiTestModule({ clock, payments, paymentAccounts }).overrideProvider(CUSTOMER_DETAILS_SWEEP_TICKS).useValue(sweepTicks),
    );
    const vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    const accountId = await new TuesdayAtBelleville(app, vendor, paymentAccounts, payments).holdAnOrder();
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
  });

  afterEach(async () => {
    await app.close();
  });

  it('erases the customer’s email at midnight, Paris time, at the end of the market day', async () => {
    clock.moveTo('2026-06-23T22:00:00.000Z');
    sweepTicks.next();

    expect(await customerEmail()).toBe(SHREDDED);
  });
});
