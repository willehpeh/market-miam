import { Url } from '@market-miam/common';
import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { aCheckout, paymentsContract } from '@market-miam/testing';
import { CustomerName, DisputeId, PaymentAccountId, PaymentId, PaymentsUnreachableError, RefundId } from '@market-miam/ordering';
import { checkoutIdAt, StripeCustomer } from '../../testing/stripe-customer';
import { StripeNotices } from '../../testing/stripe-notices';
import { SecretKey } from './secret-key';
import { StripeApi } from './stripe-api';
import { StripeForm } from './stripe-form';
import { stripePaymentNoticesContract } from '../../testing/stripe-payment-notices.contract';
import { StripePayments } from './stripe-payments';

const key = process.env['STRIPE_SANDBOX_KEY'];
const account = process.env['STRIPE_SANDBOX_PAYMENTS_ACCOUNT'];

if (!key || !account) {
  throw new Error('Set STRIPE_SANDBOX_KEY to a sandbox key and STRIPE_SANDBOX_PAYMENTS_ACCOUNT to the Express account onboarded by hand for it.');
}
if (!/^(sk|rk)_test_/.test(key)) {
  throw new Error('The sandbox contract takes payments: give it a sandbox key, never a live one.');
}

const STRIPE = 'https://api.stripe.com/';
const stripe = new StripeApi(new Url(STRIPE), new SecretKey(key), () => new PaymentsUnreachableError(), 30_000);

afterAll(async () => {
  const response = await stripe.get('v1/payment_intents?limit=100', account);
  const { data } = (await response.json()) as { data: { id: string; status: string }[] };
  for (const { id } of data.filter(({ status }) => status === 'requires_capture')) {
    const cancelled = await stripe.postForm(`v1/payment_intents/${id}/cancel`, { form: new StripeForm(), idempotencyKey: randomUUID(), account });
    if (!cancelled.ok) {
      throw new Error(`Stripe would not release ${id}: ${cancelled.status} ${await cancelled.text()}`);
    }
  }
});

const payments = new StripePayments(stripe);
const accountId = new PaymentAccountId(account);

async function firstOf(list: string, paymentId: PaymentId, withinMs = 30_000): Promise<string> {
  const deadline = Date.now() + withinMs;
  while (Date.now() < deadline) {
    const response = await stripe.get(`v1/${list}?payment_intent=${paymentId.value()}`, account);
    const { data } = (await response.json()) as { data: { id: string }[] };
    if (data.length > 0) {
      return data[0].id;
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  throw new Error(`Stripe showed none of ${list} on ${paymentId.value()} within ${withinMs} ms`);
}

paymentsContract("StripePayments on Stripe's sandbox", () => ({
  payments,
  accountId,
  customer: (email) => new StripeCustomer(STRIPE, key, account, email),
  refundOf: async (paymentId) => new RefundId(await firstOf('refunds', paymentId)),
  disputeOf: async (paymentId) => new DisputeId(await firstOf('disputes', paymentId)),
}));

stripePaymentNoticesContract("StripePayments on Stripe's sandbox", () => ({
  payments,
  accountId,
  customer: (email) => new StripeCustomer(STRIPE, key, account, email),
  refundOf: async (paymentId) => new RefundId(await firstOf('refunds', paymentId)),
  notices: new StripeNotices(stripe, 30_000, account),
}));

describe("StripePayments on Stripe's sandbox, what the port can't show", () => {
  const aHeldPayment = async (): Promise<PaymentId> => {
    const checkoutId = await new StripeCustomer(STRIPE, key, account, 'marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));
    return (await payments.completedCheckout(accountId, checkoutId)).order.paymentId;
  };

  const statusOf = async (paymentId: PaymentId): Promise<string> => {
    const response = await stripe.get(`v1/payment_intents/${paymentId.value()}`, account);
    return ((await response.json()) as { status: string }).status;
  };

  const refundsOf = async (paymentId: PaymentId): Promise<unknown[]> => {
    const response = await stripe.get(`v1/refunds?payment_intent=${paymentId.value()}`, account);
    return ((await response.json()) as { data: unknown[] }).data;
  };

  it('holds the card rather than taking the payment', async () => {
    const paymentId = await aHeldPayment();

    const response = await stripe.get(`v1/payment_intents/${paymentId.value()}`, account);

    expect(await response.json()).toMatchObject({ status: 'requires_capture' });
  });

  it('puts on the payment only the order’s ID and its market day, not the customer’s name or the terms of sale', async () => {
    const checkout = { ...aCheckout(), customerName: new CustomerName('Marie') };
    const checkoutId = await new StripeCustomer(STRIPE, key, account, 'marie@example.test').pays(await payments.startCheckout(accountId, checkout));
    const { order } = await payments.completedCheckout(accountId, checkoutId);

    const response = await stripe.get(`v1/payment_intents/${order.paymentId.value()}`, account);

    expect(((await response.json()) as { metadata: object }).metadata).toStrictEqual({ orderId: checkout.orderId.value(), ...checkout.marketDay.value() });
  });

  it('counts a payment captured outside the platform, or under another key, as captured', async () => {
    const paymentId = await aHeldPayment();
    await stripe.postForm(`v1/payment_intents/${paymentId.value()}/capture`, { form: new StripeForm(), idempotencyKey: randomUUID(), account });

    await payments.capture(accountId, paymentId);

    expect(await statusOf(paymentId)).toBe('succeeded');
  });

  it('refuses the capture of a hold released, naming Stripe’s code', async () => {
    const paymentId = await aHeldPayment();
    await stripe.postForm(`v1/payment_intents/${paymentId.value()}/cancel`, { form: new StripeForm(), idempotencyKey: randomUUID(), account });

    await expect(payments.capture(accountId, paymentId)).rejects.toMatchObject({
      name: 'CaptureRefusedError',
      code: 'payment_intent_unexpected_state',
    });
  });

  it('counts a hold released outside the platform as released, as Stripe’s 7-day expiry or the vendor leaves it', async () => {
    const paymentId = await aHeldPayment();
    await stripe.postForm(`v1/payment_intents/${paymentId.value()}/cancel`, { form: new StripeForm(), idempotencyKey: randomUUID(), account });

    await payments.release(accountId, paymentId);

    expect(await statusOf(paymentId)).toBe('canceled');
  });

  it('refuses the release of a payment taken, naming Stripe’s code', async () => {
    const paymentId = await aHeldPayment();
    await payments.capture(accountId, paymentId);

    await expect(payments.release(accountId, paymentId)).rejects.toMatchObject({
      name: 'ReleaseRefusedError',
      code: 'payment_intent_unexpected_state',
    });
  });

  it('counts a payment refunded in full outside the platform as refunded', async () => {
    const paymentId = await aHeldPayment();
    await payments.capture(accountId, paymentId);
    await stripe.postForm('v1/refunds', {
      form: new StripeForm().with({ payment_intent: paymentId.value() }).within('metadata', new StripeForm().with({ purpose: 'refunded by hand' })),
      idempotencyKey: randomUUID(),
      account,
    });

    await payments.refund(accountId, paymentId);

    expect(await refundsOf(paymentId)).toHaveLength(1);
  });

  it('closes the page when the checkout expires', async () => {
    const checkout = aCheckout();
    const address = await payments.startCheckout(accountId, checkout);

    const response = await stripe.get(`v1/checkout/sessions/${checkoutIdAt(address).value()}`, account);

    expect(await response.json()).toMatchObject({ expires_at: Math.floor(Date.parse(checkout.expiresAt.value()) / 1000) });
  });
});
