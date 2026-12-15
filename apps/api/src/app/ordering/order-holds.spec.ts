import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Clock, Instant, StubClock } from '@market-miam/common';
import { InMemoryPaymentAccounts, InMemoryPayments, PaymentAccountId, PaymentId } from '@market-miam/ordering';
import { bootApiTestApp, FIXED_NOW, testVendor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { holdAnOrderToday } from './an-order-held-today';
import { TUESDAY } from './tuesday-at-belleville';

describe('What becomes of an order’s hold', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let payments: InMemoryPayments;
  let paymentAccounts: InMemoryPaymentAccounts;
  let accountId: string;
  let now: string;
  const clock: Clock = new StubClock(() => new Instant(now));

  beforeEach(async () => {
    now = FIXED_NOW;
    payments = new InMemoryPayments();
    paymentAccounts = new InMemoryPaymentAccounts();
    app = await bootApiTestApp({ clock, payments, paymentAccounts });
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
    accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts });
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

  it('releases the hold of an order refused', async () => {
    await vendor.refuseOrder('market-1', 'order-1').expect(204);

    await app.get(Subscriptions).drain();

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
          vendorId: 'acme-bakery',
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
});
