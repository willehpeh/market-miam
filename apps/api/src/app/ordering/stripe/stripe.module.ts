import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentAccounts, PaymentAccountsUnreachableError, Payments, PaymentsUnreachableError } from '@market-miam/ordering';
import { StripeApi } from './stripe-api';
import { StripePaymentAccounts } from './stripe-payment-accounts';
import { StripePayments } from './stripe-payments';

const stripeFor = (config: ConfigService, unreachable: () => Error) =>
  new StripeApi(config.getOrThrow<string>('STRIPE_API_URL'), config.getOrThrow<string>('STRIPE_SECRET_KEY'), unreachable);

@Global()
@Module({
  providers: [
    {
      provide: PaymentAccounts,
      useFactory: (config: ConfigService) => new StripePaymentAccounts(stripeFor(config, () => new PaymentAccountsUnreachableError())),
      inject: [ConfigService],
    },
    {
      provide: Payments,
      useFactory: (config: ConfigService) => new StripePayments(stripeFor(config, () => new PaymentsUnreachableError())),
      inject: [ConfigService],
    },
  ],
  exports: [PaymentAccounts, Payments],
})
export class StripeModule {}
