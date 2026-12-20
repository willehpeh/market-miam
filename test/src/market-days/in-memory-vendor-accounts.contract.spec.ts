import { vendorAccountsContract } from './vendor-accounts.contract';
import { InMemoryVendorAccounts } from '@market-miam/vendors';

vendorAccountsContract('InMemoryVendorAccounts', (existing) => new InMemoryVendorAccounts(existing));
