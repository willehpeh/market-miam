import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments, PaymentAccountId, PaymentId } from '@market-miam/ordering';
import { bootApiTestApp, FIXED_NOW, fixedClock, testVendor } from '../testing/api-test-app';
import { EventLog } from '../testing/event-log';
import { StripeEvents } from '../testing/stripe-events';
import { VendorApi } from '../testing/vendor-api';
import { holdAnOrderToday } from './an-order-held-today';
import { registerSpanCapture } from '../testing/span-capture';
import { StubPayments } from '../testing/stub-payments';
import { PaymentWithoutOrderIdError } from './stripe/payment-without-order-id.error';
import { TUESDAY } from './tuesday-at-belleville';

const exporter = registerSpanCapture();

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

  it.each(['v1.refund.created', 'v1.refund.updated'])('records a payment refunded from Stripe’s thin %s', async (type) => {
    const accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await payments.capture(new PaymentAccountId(accountId), new PaymentId('pi_test_1'));
    await new StripeEvents(app).paymentSucceeded('evt_test_3', 'pi_test_1', accountId).expect(200);
    await payments.refund(new PaymentAccountId(accountId), new PaymentId('pi_test_1'));

    await new StripeEvents(app).refundChanged('evt_test_4', type, payments.refundOf(new PaymentId('pi_test_1')).value(), accountId);

    expect(await new EventLog(app).ofType('PaymentRefunded')).toEqual([
      expect.objectContaining({
        payload: {
          vendorId: 'acme-bakery',
          orderId: 'order-1',
          marketId: 'market-1',
          date: TUESDAY,
          paymentId: 'pi_test_1',
          refundId: 're_1',
          amount: 3800,
          refundedAt: FIXED_NOW,
        },
      }),
    ]);
  });

  it('records a refund failed from Stripe’s thin v1.refund.failed', async () => {
    const accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await payments.capture(new PaymentAccountId(accountId), new PaymentId('pi_test_1'));
    await new StripeEvents(app).paymentSucceeded('evt_test_3', 'pi_test_1', accountId).expect(200);
    await payments.refund(new PaymentAccountId(accountId), new PaymentId('pi_test_1'));
    await new StripeEvents(app).refundChanged('evt_test_4', 'v1.refund.created', 're_1', accountId).expect(200);
    payments.showRefund({ refundId: 're_1', paymentId: 'pi_test_1', amount: 3800, state: 'failed' });

    await new StripeEvents(app).refundChanged('evt_test_5', 'v1.refund.failed', 're_1', accountId);

    expect(await new EventLog(app).ofType('RefundFailed')).toEqual([
      expect.objectContaining({
        payload: {
          vendorId: 'acme-bakery',
          orderId: 'order-1',
          marketId: 'market-1',
          date: TUESDAY,
          paymentId: 'pi_test_1',
          refundId: 're_1',
          amount: 3800,
          failedAt: FIXED_NOW,
        },
      }),
    ]);
  });

  it('records a payment disputed from Stripe’s thin v1.charge.dispute.funds_withdrawn', async () => {
    const accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await payments.capture(new PaymentAccountId(accountId), new PaymentId('pi_test_1'));
    await new StripeEvents(app).paymentSucceeded('evt_test_3', 'pi_test_1', accountId).expect(200);
    payments.showDispute({ disputeId: 'du_test_1', paymentId: 'pi_test_1', amount: 3800, state: 'open' });

    await new StripeEvents(app).disputeChanged('evt_test_4', 'v1.charge.dispute.funds_withdrawn', 'du_test_1', accountId);

    expect(await new EventLog(app).ofType('PaymentDisputed')).toEqual([
      expect.objectContaining({
        payload: {
          vendorId: 'acme-bakery',
          orderId: 'order-1',
          marketId: 'market-1',
          date: TUESDAY,
          paymentId: 'pi_test_1',
          disputeId: 'du_test_1',
          amount: 3800,
          disputedAt: FIXED_NOW,
        },
      }),
    ]);
  });

  it.each([
    ['won', 'DisputeWon', 'wonAt'],
    ['lost', 'DisputeLost', 'lostAt'],
  ] as const)('records a dispute %s from Stripe’s thin v1.charge.dispute.closed', async (state, type, time) => {
    const accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);
    await payments.capture(new PaymentAccountId(accountId), new PaymentId('pi_test_1'));
    await new StripeEvents(app).paymentSucceeded('evt_test_3', 'pi_test_1', accountId).expect(200);
    payments.showDispute({ disputeId: 'du_test_1', paymentId: 'pi_test_1', amount: 3800, state: 'open' });
    await new StripeEvents(app).disputeChanged('evt_test_4', 'v1.charge.dispute.funds_withdrawn', 'du_test_1', accountId).expect(200);
    payments.showDispute({ disputeId: 'du_test_1', paymentId: 'pi_test_1', amount: 3800, state });

    await new StripeEvents(app).disputeChanged('evt_test_5', 'v1.charge.dispute.closed', 'du_test_1', accountId);

    expect(await new EventLog(app).ofType(type)).toEqual([
      expect.objectContaining({
        payload: { vendorId: 'acme-bakery', orderId: 'order-1', marketId: 'market-1', date: TUESDAY, paymentId: 'pi_test_1', disputeId: 'du_test_1', [time]: FIXED_NOW },
      }),
    ]);
  });

  it('dates a payment event by when Stripe sent it, not when it arrived', async () => {
    const accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts });

    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId, { created: '2026-06-23T08:58:30.000Z' });

    expect(await new EventLog(app).ofType('OrderPlaced')).toEqual([
      expect.objectContaining({ payload: expect.objectContaining({ placedAt: '2026-06-23T08:58:30.000Z' }) }),
    ]);
  });

  it('answers 503 while Stripe doesn’t yet show the payment taken, for Stripe to deliver it again', async () => {
    const accountId = await holdAnOrderToday(app, vendor, { payments, paymentAccounts });
    await new StripeEvents(app).checkoutCompleted('evt_test_2', 'cs_test_1', accountId).expect(200);

    await new StripeEvents(app).paymentSucceeded('evt_test_3', 'pi_test_1', accountId).expect(503);
  });
});

describe('Recording a payment naming no order over HTTP', () => {
  let app: INestApplication;

  beforeEach(async () => {
    exporter.reset();
    app = await bootApiTestApp({ clock: fixedClock, payments: new StubPayments(new PaymentWithoutOrderIdError(new PaymentId('pi_test_old'))) });
  });

  afterEach(async () => {
    await app.close();
  });

  it('answers 200 to a payment event naming no order, the payment’s ID on its trace, as Stripe would otherwise deliver it again for days', async () => {
    await new StripeEvents(app).paymentCanceled('evt_test_1', 'pi_test_old', 'acct_test_1').expect(200);

    expect(exporter.getFinishedSpans().map(({ name, attributes }) => ({ name, attributes }))).toContainEqual({
      name: 'payment without order',
      attributes: { 'payment.id': 'pi_test_old', 'exception.slug': 'payment-without-order' },
    });
  });
});
