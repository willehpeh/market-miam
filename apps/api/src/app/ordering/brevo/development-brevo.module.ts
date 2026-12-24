import { Global, Module } from '@nestjs/common';
import { CustomerEmails, InMemoryCustomerEmails, InMemoryOperatorEmails, InMemoryVendorEmails, OperatorEmails, VendorEmails } from '@market-miam/ordering';

@Global()
@Module({
  providers: [
    { provide: CustomerEmails, useClass: InMemoryCustomerEmails },
    { provide: VendorEmails, useClass: InMemoryVendorEmails },
    { provide: OperatorEmails, useClass: InMemoryOperatorEmails },
  ],
  exports: [CustomerEmails, VendorEmails, OperatorEmails],
})
export class DevelopmentBrevoModule {}
