import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments, PaymentAccountId, PaymentId } from '@market-miam/ordering';
import { apiTestModule, FIXED_NOW, startApp, testVendor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { FakeClock } from '../testing/fake-clock';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { Visitor } from '../testing/visitor';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { TuesdayAtBelleville } from './tuesday-at-belleville';
import { TUESDAY } from '../testing/planned-tuesday';
import { SweepTime } from '../testing/sweep-time';

describe('What becomes of an order’s hold', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let belleville: TuesdayAtBelleville;
  let payments: InMemoryPayments;
  let paymentAccounts: InMemoryPaymentAccounts;
  let accountId: string;
  let sweepTime: SweepTime;
  let clock: FakeClock;

  beforeEach(async () => {
    clock = new FakeClock(FIXED_NOW);
    sweepTime = new SweepTime();
    payments = new InMemoryPayments();
    paymentAccounts = new InMemoryPaymentAccounts();
    app = await startApp(
      apiTestModule({ clock, payments, paymentAccounts, sweepTime }),
    );
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    belleville = new TuesdayAtBelleville(app, vendor, paymentAccounts, payments);
    accountId = await belleville.holdAnOrder();
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
  });

  afterEach(async () => {
    await app.close();
  });

  it('captures the hold of an order accepted', async () => {
    await vendor.acceptOrder('market-1', 'order-1').expect(204);

    await app.get(Subscriptions).drain();

    expect(payments.capturedPayments()).toEqual([{ accountId, paymentId: 'pi_test_1' }]);
  });

  it('reads an accepted order whose capture the bank declines as unpaid, for the vendor and the customer, its hold released', async () => {
    payments.declineCapturesOf('pi_test_1');
    await app.get(Subscriptions).drain();
    await vendor.acceptOrder('market-1', 'order-1').expect(204);

    await app.get(Subscriptions).drain();

    expect((await vendor.todaysOrders('market-1').expect(200)).body).toEqual([expect.objectContaining({ orderId: 'order-1', state: 'unpaid' })]);
    expect((await new Visitor(app).order('acme', 'market-1', TUESDAY, 'order-1').expect(200)).body).toMatchObject({ state: 'unpaid' });
    expect(payments.releasedHolds()).toEqual([{ accountId, paymentId: 'pi_test_1' }]);
  });

  it('refunds a payment captured by hand', async () => {
    await payments.capture(new PaymentAccountId(accountId), new PaymentId('pi_test_1'));
    await new StripeEvents(app).paymentSucceeded('evt_test_3', 'pi_test_1', accountId).expect(200);

    await app.get(Subscriptions).drain();

    expect(payments.refundedPayments()).toEqual([{ accountId, paymentId: 'pi_test_1' }]);
  });

  it('withdraws a vendor’s orders awaiting an answer once their account stops taking payments', async () => {
    paymentAccounts.disableCardPayments(accountId);

    await new StripeEvents(app).accountUpdated('evt_test_3', accountId).expect(200);
    await app.get(Subscriptions).drain();

    expect(await new EventLog(app).ofType('OrderWithdrawn')).toEqual([
      expect.objectContaining({
        payload: {
          orderId: 'order-1',
          marketId: 'market-1',
          date: TUESDAY,
          paymentId: 'pi_test_1',
          accountId,
          withdrawnAt: FIXED_NOW,
        },
      }),
    ]);
  });

  it('expires an order past its deadline within a minute, its hold then released', async () => {
    await app.get(Subscriptions).drain();
    clock.moveTo('2026-06-23T09:16:00.000Z');

    sweepTime.aMinutePasses();
    await app.get(Subscriptions).drain();

    expect(await new EventLog(app).ofType('OrderExpired')).toEqual([
      expect.objectContaining({ payload: expect.objectContaining({ orderId: 'order-1', expiredAt: '2026-06-23T09:16:00.000Z' }) }),
    ]);
    expect(payments.releasedHolds()).toEqual([{ accountId, paymentId: 'pi_test_1' }]);
  });
});
