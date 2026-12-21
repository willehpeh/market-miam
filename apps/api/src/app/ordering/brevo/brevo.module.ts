import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Email, Url } from '@market-miam/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { CustomerEmails, VendorEmails } from '@market-miam/ordering';
import { BrevoApi } from './brevo-api';
import { BrevoCustomerEmails } from './brevo-customer-emails';
import { BrevoKey } from './brevo-key';
import { BrevoOutbox } from './brevo-outbox';
import { BrevoVendorEmails } from './brevo-vendor-emails';

@Global()
@Module({
  providers: [
    {
      provide: BrevoOutbox,
      useFactory: (config: ConfigService) =>
        new BrevoOutbox(
          new BrevoApi(new Url(config.getOrThrow<string>('BREVO_API_URL')), new BrevoKey(config.getOrThrow<string>('BREVO_API_KEY'))),
          new Email(config.getOrThrow<string>('CUSTOMER_EMAILS_SENDER')),
        ),
      inject: [ConfigService],
    },
    { provide: CustomerEmails, useFactory: (outbox: BrevoOutbox) => new BrevoCustomerEmails(outbox), inject: [BrevoOutbox] },
    {
      provide: VendorEmails,
      useFactory: (outbox: BrevoOutbox, queries: QueryGateway) => new BrevoVendorEmails(outbox, queries),
      inject: [BrevoOutbox, QueryGateway],
    },
  ],
  exports: [CustomerEmails, VendorEmails],
})
export class BrevoModule {}
