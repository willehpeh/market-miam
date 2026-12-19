import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Email, Url } from '@market-miam/common';
import { CustomerEmails } from '@market-miam/ordering';
import { BrevoApi } from './brevo-api';
import { BrevoCustomerEmails } from './brevo-customer-emails';
import { BrevoKey } from './brevo-key';

@Global()
@Module({
  providers: [
    {
      provide: CustomerEmails,
      useFactory: (config: ConfigService) =>
        new BrevoCustomerEmails(
          new BrevoApi(new Url(config.getOrThrow<string>('BREVO_API_URL')), new BrevoKey(config.getOrThrow<string>('BREVO_API_KEY'))),
          new Email(config.getOrThrow<string>('CUSTOMER_EMAILS_SENDER')),
        ),
      inject: [ConfigService],
    },
  ],
  exports: [CustomerEmails],
})
export class BrevoModule {}
