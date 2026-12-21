import { Global, Module } from '@nestjs/common';
import { CustomerEmails, InMemoryCustomerEmails, InMemoryVendorEmails, VendorEmails } from '@market-miam/ordering';

@Global()
@Module({
  providers: [
    { provide: CustomerEmails, useClass: InMemoryCustomerEmails },
    { provide: VendorEmails, useClass: InMemoryVendorEmails },
  ],
  exports: [CustomerEmails, VendorEmails],
})
export class DevelopmentBrevoModule {}
