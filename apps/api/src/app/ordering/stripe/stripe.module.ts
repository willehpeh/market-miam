import { Global, Module, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Url } from '@market-miam/common';
import { Outages } from '@market-miam/event-sourcing';
import { PaymentAccounts, PaymentAccountsUnreachableError, Payments, PaymentsUnreachableError } from '@market-miam/ordering';
import { EventDestinations } from './event-destinations';
import { KeyRefusedByStripeError } from './key-refused-by-stripe.error';
import { SecretKey } from './secret-key';
import { StripeApi } from './stripe-api';
import { StripeEventDestinations } from './stripe-event-destinations';
import { StripePaymentAccounts } from './stripe-payment-accounts';
import { StripePayments } from './stripe-payments';

const stripeFor = (config: ConfigService, unreachable: () => Error) =>
  new StripeApi(
    new Url(config.getOrThrow<string>('STRIPE_API_URL')),
    new SecretKey(config.getOrThrow<string>('STRIPE_SECRET_KEY')),
    unreachable,
  );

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
    {
      provide: EventDestinations,
      useFactory: (config: ConfigService) => new StripeEventDestinations(stripeFor(config, () => new PaymentsUnreachableError())),
      inject: [ConfigService],
    },
  ],
  exports: [PaymentAccounts, Payments, EventDestinations],
})
export class StripeModule implements OnModuleInit {
  constructor(private readonly outages: Outages) {}

  onModuleInit(): void {
    this.outages.add(PaymentsUnreachableError, PaymentAccountsUnreachableError, KeyRefusedByStripeError);
  }
}
