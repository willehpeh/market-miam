import { describe, expect, it } from 'vitest';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PaymentAccounts, Payments } from '@market-miam/ordering';
import { OutagesStandIn } from '../../testing/outages-stand-in';
import { StripeModule } from './stripe.module';
import { StripePaymentAccounts } from './stripe-payment-accounts';
import { StripePayments } from './stripe-payments';

describe('StripeModule', () => {
  it('answers both of Ordering’s Stripe ports with Stripe’s adapters', async () => {
    const app = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          skipProcessEnv: true,
          load: [() => ({ STRIPE_API_URL: 'https://api.stripe.test/', STRIPE_SECRET_KEY: 'sk_test_fake' })],
        }),
        OutagesStandIn,
        StripeModule,
      ],
    }).compile();

    expect([app.get(PaymentAccounts), app.get(Payments)]).toEqual([expect.any(StripePaymentAccounts), expect.any(StripePayments)]);
  });
});
