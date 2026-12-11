import { Global, Module } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments, PaymentAccounts, Payments } from '@market-miam/ordering';

@Global()
@Module({
  providers: [
    { provide: PaymentAccounts, useClass: InMemoryPaymentAccounts },
    { provide: Payments, useClass: InMemoryPayments },
  ],
  exports: [PaymentAccounts, Payments],
})
export class DevelopmentStripeModule {}
