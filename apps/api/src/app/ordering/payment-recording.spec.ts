import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments, PaymentAccountId, PaymentId } from '@market-miam/ordering';
import { bootApiTestApp, FIXED_NOW, fixedClock, testVendor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { holdAnOrderToday } from './an-order-held-today';
import { TUESDAY } from './tuesday-at-belleville';

describe('Recording a payment over HTTP', () => {
  let app: INestApplication;
  let vendor: VendorApi;
  let payments: InMemoryPayments;
  let paymentAccounts: InMemoryPaymentAccounts;

  beforeEach(async () => {
    payments = new InMemoryPayments();
    paymentAccounts = new InMemoryPaymentAccounts();
    app = await bootApiTestApp({ clock: fixedClock, payments, paymentAccounts });
    vendor = new VendorApi(app, testVendor.vendorId.value(), testVendor.email.value());
  });

  afterEach(async () => {
    await app.close();
  });

  it('records a payment Stripe says it took, from its thin v1.payment_intent.succeeded, as captured by hand on an order awaiting an answer', async () => {
    const accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await payments.capture(new PaymentAccountId(accountId), new PaymentId('pi_test_1'));

    await new StripeEvents(app).paymentSucceeded('evt_test_3', 'pi_test_1', accountId);

    expect(await new EventLog(app).ofType('PaymentCapturedByHand')).toEqual([
      expect.objectContaining({
        payload: {
          vendorId: 'acme-bakery',
          orderId: 'order-1',
          marketId: 'market-1',
          date: TUESDAY,
          paymentId: 'pi_test_1',
          accountId,
          amount: 3800,
          capturedAt: FIXED_NOW,
        },
      }),
    ]);
  });

  it('records a hold released from Stripe’s thin v1.payment_intent.canceled, on an order awaiting an answer', async () => {
    const accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await payments.release(new PaymentAccountId(accountId), new PaymentId('pi_test_1'));

    await new StripeEvents(app).paymentCanceled('evt_test_3', 'pi_test_1', accountId);

    expect(await new EventLog(app).ofType('HoldReleased')).toEqual([
      expect.objectContaining({
        payload: { vendorId: 'acme-bakery', orderId: 'order-1', marketId: 'market-1', date: TUESDAY, paymentId: 'pi_test_1', releasedAt: FIXED_NOW },
      }),
    ]);
  });

  it('answers 503 while Stripe doesn’t yet show the payment taken, for Stripe to deliver it again', async () => {
    const accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);

    await new StripeEvents(app).paymentSucceeded('evt_test_3', 'pi_test_1', accountId).expect(503);
  });
});
