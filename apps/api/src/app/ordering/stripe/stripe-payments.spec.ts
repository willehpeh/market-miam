import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Url } from '@market-miam/common';
import { PaymentAccountId } from '@market-miam/ordering';
import { FakeStripe } from '../../testing/fake-stripe';
import { StripeCustomer } from '../../testing/stripe-customer';
import { CheckoutWithoutOrderIdError } from './checkout-without-order-id.error';
import { StripeApi } from './stripe-api';
import { StripePayments } from './stripe-payments';

const ACCOUNT = 'acct_fake_1';

describe('StripePayments on FakeStripe', () => {
  let stripe: FakeStripe;
  let baseUrl: string;
  let payments: StripePayments;

  beforeEach(async () => {
    stripe = new FakeStripe();
    baseUrl = await stripe.start();
    payments = new StripePayments(new StripeApi(baseUrl, 'sk_test_fake', () => new Error('Stripe could not be reached')), new Url('https://acme.marketmiam.test/'));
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

  it('throws on a held page naming no order, which only a bug could make', async () => {
    const checkoutId = await new StripeCustomer(baseUrl, 'sk_test_fake', ACCOUNT, 'marie@example.test').pays(await aPageNamingNoOrder());

    await expect(payments.completedCheckout(new PaymentAccountId(ACCOUNT), checkoutId)).rejects.toThrow(CheckoutWithoutOrderIdError);
  });
});
