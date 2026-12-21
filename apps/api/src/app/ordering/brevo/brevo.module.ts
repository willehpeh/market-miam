import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Email, Url } from '@market-miam/common';
import { QueryGateway } from '@market-miam/event-sourcing';
import { CustomerEmails, VendorEmails } from '@market-miam/ordering';
import { BrevoApi } from './brevo-api';
import { BrevoCustomerEmails } from './brevo-customer-emails';
import { BrevoKey } from './brevo-key';
import { BrevoVendorEmails } from './brevo-vendor-emails';

@Global()
@Module({
  providers: [
    {
      provide: BrevoApi,
      useFactory: (config: ConfigService) =>
        new BrevoApi(new Url(config.getOrThrow<string>('BREVO_API_URL')), new BrevoKey(config.getOrThrow<string>('BREVO_API_KEY'))),
      inject: [ConfigService],
    },
    {
      provide: CustomerEmails,
      useFactory: (api: BrevoApi, config: ConfigService) => new BrevoCustomerEmails(api, new Email(config.getOrThrow<string>('CUSTOMER_EMAILS_SENDER'))),
      inject: [BrevoApi, ConfigService],
    },
    {
      provide: VendorEmails,
      useFactory: (api: BrevoApi, config: ConfigService, queries: QueryGateway) =>
        new BrevoVendorEmails(api, new Email(config.getOrThrow<string>('CUSTOMER_EMAILS_SENDER')), queries),
      inject: [BrevoApi, ConfigService, QueryGateway],
    },
  ],
  exports: [CustomerEmails, VendorEmails],
})
export class BrevoModule {}
