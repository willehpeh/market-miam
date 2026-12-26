import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Url } from '@market-miam/common';
import { CheckoutId, DisputeId, PaymentAccountId, PaymentId, PaymentsUnreachableError, RefundId } from '@market-miam/ordering';
import { aCheckout } from '@market-miam/testing';
import { FakeStripe } from '../../testing/fake-stripe';
import { registerSpanCapture } from '../../testing/span-capture';
import { StripeCustomer } from '../../testing/stripe-customer';
import { CheckoutNotFoundAtStripeError } from './checkout-not-found-at-stripe.error';
import { CheckoutRefusedByStripeError } from './checkout-refused-by-stripe.error';
import { CheckoutWithoutOrderIdError } from './checkout-without-order-id.error';
import { PaymentNotFoundAtStripeError } from './payment-not-found-at-stripe.error';
import { PaymentWithoutOrderIdError } from './payment-without-order-id.error';
import { DisputeNotFoundAtStripeError } from './dispute-not-found-at-stripe.error';
import { RefundNotFoundAtStripeError } from './refund-not-found-at-stripe.error';
import { SecretKey } from './secret-key';
import { StripeApi } from './stripe-api';
import { StripeForm } from './stripe-form';
import { StripePayments } from './stripe-payments';

const ACCOUNT = 'acct_fake_1';
const ACCOUNT_ID = new PaymentAccountId(ACCOUNT);

const exporter = registerSpanCapture();

describe('StripePayments on FakeStripe', () => {
  let stripe: FakeStripe;
  let baseUrl: string;
  let api: StripeApi;
  let payments: StripePayments;

  beforeEach(async () => {
    exporter.reset();
    stripe = new FakeStripe();
    baseUrl = await stripe.start();
    api = new StripeApi(new Url(baseUrl), new SecretKey('sk_test_fake'), () => new PaymentsUnreachableError());
    payments = new StripePayments(api);
  });

  afterEach(async () => {
    await stripe.stop();
  });

  async function aPageNamingNoOrder(): Promise<Url> {
    const response = await fetch(new URL('v1/checkout/sessions', baseUrl), {
      method: 'POST',
      headers: { 'stripe-version': '2026-10-28.endive', 'stripe-account': ACCOUNT, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        mode: 'payment',
        success_url: 'https://elsewhere.test/',
        'line_items[0][quantity]': '1',
        'line_items[0][price_data][currency]': 'eur',
        'line_items[0][price_data][unit_amount]': '650',
        'line_items[0][price_data][product_data][name]': 'Tarte',
      }),
    });
    return new Url(((await response.json()) as { url: string }).url);
  }

  async function aHeldPayment(): Promise<PaymentId> {
    const checkoutId = await new StripeCustomer(baseUrl, 'sk_test_fake', ACCOUNT, 'marie@example.test').pays(await payments.startCheckout(ACCOUNT_ID, aCheckout()));
    return (await payments.completedCheckout(ACCOUNT_ID, checkoutId)).order.paymentId;
  }

  async function aDispute(): Promise<DisputeId> {
    const checkoutId = await new StripeCustomer(baseUrl, 'sk_test_fake', ACCOUNT, 'marie@example.test').paysThenDisputes(await payments.startCheckout(ACCOUNT_ID, aCheckout()));
    const { paymentId } = (await payments.completedCheckout(ACCOUNT_ID, checkoutId)).order;
    await payments.capture(ACCOUNT_ID, paymentId);
    return new DisputeId(stripe.disputeOf(paymentId.value()));
  }

  async function aRefund(): Promise<RefundId> {
    const paymentId = await aHeldPayment();
    await payments.capture(ACCOUNT_ID, paymentId);
    await payments.refund(ACCOUNT_ID, paymentId);
    return new RefundId(stripe.refundOf(paymentId.value()));
  }

  it('ends a capture Stripe refuses without throwing, so the captures behind it go on', async () => {
    const paymentId = await aHeldPayment();
    stripe.expireHold(paymentId.value());

    await expect(payments.capture(ACCOUNT_ID, paymentId)).resolves.toBeUndefined();
  });

  it('ends a capture on an account the platform can no longer reach, so the captures behind it go on', async () => {
    const paymentId = await aHeldPayment();
    stripe.loseAccessTo(ACCOUNT);

    await expect(payments.capture(ACCOUNT_ID, paymentId)).resolves.toBeUndefined();

    expect(exporter.getFinishedSpans().map(({ attributes }) => attributes['stripe.error.code'])).toEqual(['account_invalid']);
  });

  it('records a capture Stripe refuses on its trace, with Stripe’s answer', async () => {
    const paymentId = await aHeldPayment();
    stripe.expireHold(paymentId.value());

    await payments.capture(ACCOUNT_ID, paymentId);

    expect(exporter.getFinishedSpans().map(({ name, attributes }) => ({ name, attributes }))).toEqual([
      {
        name: 'capture refused',
        attributes: {
          'payment.id': paymentId.value(),
          'payment.account_id': ACCOUNT,
          'stripe.status': 400,
          'stripe.error.code': 'payment_intent_unexpected_state',
          'stripe.error.message': expect.any(String),
          'exception.slug': 'capture-refused',
        },
      },
    ]);
  });

  it('records a release Stripe refuses on its trace, with Stripe’s answer', async () => {
    const paymentId = await aHeldPayment();
    stripe.expireHold(paymentId.value());

    await payments.release(ACCOUNT_ID, paymentId);

    expect(exporter.getFinishedSpans().map(({ name, attributes }) => ({ name, attributes }))).toEqual([
      {
        name: 'release refused',
        attributes: {
          'payment.id': paymentId.value(),
          'payment.account_id': ACCOUNT,
          'stripe.status': 400,
          'stripe.error.code': 'payment_intent_unexpected_state',
          'stripe.error.message': expect.any(String),
          'exception.slug': 'release-refused',
        },
      },
    ]);
  });

  it('records a refund Stripe refuses on its trace, with Stripe’s answer', async () => {
    const paymentId = await aHeldPayment();
    await payments.capture(ACCOUNT_ID, paymentId);
    await api.postForm('v1/refunds', { form: new StripeForm().with({ payment_intent: paymentId.value() }), idempotencyKey: 'by-hand', account: ACCOUNT });

    await payments.refund(ACCOUNT_ID, paymentId);

    expect(exporter.getFinishedSpans().map(({ name, attributes }) => ({ name, attributes }))).toEqual([
      {
        name: 'refund refused',
        attributes: {
          'payment.id': paymentId.value(),
          'payment.account_id': ACCOUNT,
          'stripe.status': 400,
          'stripe.error.code': 'charge_already_refunded',
          'stripe.error.message': expect.any(String),
          'exception.slug': 'refund-refused',
        },
      },
    ]);
  });

  it.each([
    ['failed', 'failed'],
    ['pending', 'pending'],
    ['requires_action', 'pending'],
    ['canceled', 'cancelled'],
  ])('reads a refund Stripe shows %s as %s', async (status, state) => {
    const refundId = await aRefund();
    stripe.moveRefundTo(refundId.value(), status);

    expect(await payments.issuedRefund(ACCOUNT_ID, refundId)).toMatchObject({ state });
  });

  it.each([
    ['won', 'won'],
    ['lost', 'lost'],
    ['warning_closed', 'inquiryClosed'],
    ['warning_needs_response', 'open'],
    ['warning_under_review', 'open'],
    ['needs_response', 'open'],
    ['under_review', 'open'],
  ])('reads a dispute Stripe shows %s as %s', async (status, state) => {
    const disputeId = await aDispute();
    stripe.moveDisputeTo(disputeId.value(), status);

    expect(await payments.raisedDispute(ACCOUNT_ID, disputeId)).toMatchObject({ state });
  });

  it('throws on a held page naming no order, which only a bug could make', async () => {
    const checkoutId = await new StripeCustomer(baseUrl, 'sk_test_fake', ACCOUNT, 'marie@example.test').pays(await aPageNamingNoOrder());

    await expect(payments.completedCheckout(ACCOUNT_ID, checkoutId)).rejects.toThrow(CheckoutWithoutOrderIdError);
  });

  it('throws on a held page Stripe has no record of on the account, which only a bug could name', async () => {
    await expect(payments.completedCheckout(ACCOUNT_ID, new CheckoutId('cs_test_unknown'))).rejects.toThrow(CheckoutNotFoundAtStripeError);
  });

  it('throws on a payment Stripe has no record of on the account, which only a bug could name', async () => {
    await expect(payments.orderOf(ACCOUNT_ID, new PaymentId('pi_test_unknown'))).rejects.toThrow(PaymentNotFoundAtStripeError);
  });

  it('throws on a refund Stripe has no record of on the account, which only a bug could name', async () => {
    await expect(payments.issuedRefund(ACCOUNT_ID, new RefundId('re_test_unknown'))).rejects.toThrow(RefundNotFoundAtStripeError);
  });

  it('throws on a dispute Stripe has no record of on the account, which only a bug could name', async () => {
    await expect(payments.raisedDispute(ACCOUNT_ID, new DisputeId('du_test_unknown'))).rejects.toThrow(DisputeNotFoundAtStripeError);
  });

  it('throws on a payment naming no order, as a hold placed before payments named their order does', async () => {
    const checkoutId = await new StripeCustomer(baseUrl, 'sk_test_fake', ACCOUNT, 'marie@example.test').pays(await aPageNamingNoOrder());
    const response = await api.get(`v1/checkout/sessions/${checkoutId.value()}`, ACCOUNT);
    const { payment_intent } = (await response.json()) as { payment_intent: string };

    await expect(payments.orderOf(ACCOUNT_ID, new PaymentId(payment_intent))).rejects.toThrow(PaymentWithoutOrderIdError);
  });

  it.each([500, 503, 429])('leaves a checkout unstarted when Stripe answers %i, for the customer to try again', async (status) => {
    stripe.answerEveryCallWith(status);

    await expect(payments.startCheckout(ACCOUNT_ID, aCheckout())).rejects.toThrow(PaymentsUnreachableError);
  });

  it.each([500, 503, 429])('leaves a capture undone when Stripe answers %i, for it to be tried again', async (status) => {
    const paymentId = await aHeldPayment();
    stripe.answerEveryCallWith(status);

    await expect(payments.capture(ACCOUNT_ID, paymentId)).rejects.toThrow(PaymentsUnreachableError);
  });

  it.each([500, 503, 429])('leaves a hold held when Stripe answers %i, for it to be tried again', async (status) => {
    const paymentId = await aHeldPayment();
    stripe.answerEveryCallWith(status);

    await expect(payments.release(ACCOUNT_ID, paymentId)).rejects.toThrow(PaymentsUnreachableError);
  });

  it.each([500, 503, 429])('leaves a payment unrefunded when Stripe answers %i, for it to be tried again', async (status) => {
    const paymentId = await aHeldPayment();
    await payments.capture(ACCOUNT_ID, paymentId);
    stripe.answerEveryCallWith(status);

    await expect(payments.refund(ACCOUNT_ID, paymentId)).rejects.toThrow(PaymentsUnreachableError);
  });

  it.each([500, 503, 429])('leaves a refund unread when Stripe answers %i, for its notice to come again', async (status) => {
    stripe.answerEveryCallWith(status);

    await expect(payments.issuedRefund(ACCOUNT_ID, new RefundId('re_test_1'))).rejects.toThrow(PaymentsUnreachableError);
  });

  it.each([500, 503, 429])('leaves a dispute unread when Stripe answers %i, for its notice to come again', async (status) => {
    stripe.answerEveryCallWith(status);

    await expect(payments.raisedDispute(ACCOUNT_ID, new DisputeId('du_test_1'))).rejects.toThrow(PaymentsUnreachableError);
  });

  it('throws when Stripe refuses to make a page, which only a bug could cause', async () => {
    stripe.answerEveryCallWith(400);

    await expect(payments.startCheckout(ACCOUNT_ID, aCheckout())).rejects.toThrow(CheckoutRefusedByStripeError);
  });

  it.each([500, 503, 429])('leaves a held page unread when Stripe answers %i, for its notice to come again', async (status) => {
    stripe.answerEveryCallWith(status);

    await expect(payments.completedCheckout(ACCOUNT_ID, new CheckoutId('cs_test_fake_1'))).rejects.toThrow(PaymentsUnreachableError);
  });
});
