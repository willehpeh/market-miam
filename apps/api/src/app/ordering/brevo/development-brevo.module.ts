import { Global, Module } from '@nestjs/common';
import { CustomerEmails, InMemoryCustomerEmails } from '@market-miam/ordering';

@Global()
@Module({
  providers: [{ provide: CustomerEmails, useClass: InMemoryCustomerEmails }],
  exports: [CustomerEmails],
})
export class DevelopmentBrevoModule {}
