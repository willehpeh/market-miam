import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Email, Url } from '@market-miam/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { CustomerEmails, OperatorEmails, VendorEmails } from '@market-miam/ordering';
import { UpstreamStalls } from '../upstream-stalls';
import { BrevoApi } from './brevo-api';
import { BrevoCustomerEmails } from './brevo-customer-emails';
import { BrevoKey } from './brevo-key';
import { BrevoOperatorEmails } from './brevo-operator-emails';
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
    {
      provide: OperatorEmails,
      useFactory: (outbox: BrevoOutbox, queries: QueryGateway, config: ConfigService) =>
        new BrevoOperatorEmails(outbox, new UpstreamStalls(queries), new Email(config.getOrThrow<string>('OPERATOR_ALARMS_EMAIL'))),
      inject: [BrevoOutbox, QueryGateway, ConfigService],
    },
  ],
  exports: [CustomerEmails, VendorEmails, OperatorEmails],
})
export class BrevoModule {}
