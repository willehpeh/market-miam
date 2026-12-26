import { Global, Module } from '@nestjs/common';
import { InMemoryVendorAccounts, VendorAccounts } from '@market-miam/vendors';
import { Accounts } from './accounts';
import { DevelopmentAccounts } from './development-accounts';

@Global()
@Module({
  providers: [
    { provide: Accounts, useClass: DevelopmentAccounts },
    { provide: VendorAccounts, useFactory: () => new InMemoryVendorAccounts() },
  ],
  exports: [Accounts, VendorAccounts],
})
export class DevelopmentAccountsModule {}
