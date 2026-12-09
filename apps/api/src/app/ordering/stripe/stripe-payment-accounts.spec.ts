import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FakeStripe } from '../../testing/fake-stripe';
import { StripeApi } from './stripe-api';
import { StripePaymentAccounts } from './stripe-payment-accounts';

describe('StripePaymentAccounts on FakeStripe', () => {
  let stripe: FakeStripe;
  let accounts: StripePaymentAccounts;

  beforeEach(async () => {
    stripe = new FakeStripe();
    accounts = new StripePaymentAccounts(new StripeApi(await stripe.start(), 'sk_test_fake'));
  });

  afterEach(async () => {
    await stripe.stop();
  });

  it('creates the account on the preview version, the only one that makes an Express account Stripe covers', async () => {
    stripe.refuseExpressOutsideThePreview();

    expect(await accounts.createFor({ vendorId: 'vendor-1', registrationId: 'registration-1', accountToken: stripe.newAccountToken() })).toBe('created');
  });

  it('reads card payments active once Stripe has made them so', async () => {
    await accounts.createFor({ vendorId: 'vendor-1', registrationId: 'registration-1', accountToken: stripe.newAccountToken() });
    const [accountId] = stripe.accountsMadeFor('registration-1');
    stripe.completeOnboarding(accountId);

    expect(await accounts.find(accountId)).toMatchObject({ cardPayments: 'active' });
  });
});
