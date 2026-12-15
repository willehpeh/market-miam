import { Global, Module } from '@nestjs/common';
import { EventDestinations } from './event-destinations';
import { FakeEventDestinations } from './fake-event-destinations';
import { InMemoryPaymentAccounts, InMemoryPayments, PaymentAccounts, Payments } from '@market-miam/ordering';

@Global()
@Module({
  providers: [
    { provide: PaymentAccounts, useClass: InMemoryPaymentAccounts },
    { provide: Payments, useClass: InMemoryPayments },
    { provide: EventDestinations, useClass: FakeEventDestinations },
  ],
  exports: [PaymentAccounts, Payments, EventDestinations],
})
export class DevelopmentStripeModule {}
