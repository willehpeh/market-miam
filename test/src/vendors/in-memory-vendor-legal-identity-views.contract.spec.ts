import { vendorLegalIdentityViewsContract } from './vendor-legal-identity-views.contract';
import { InMemoryVendorLegalIdentityViews } from '@market-miam/vendors';

vendorLegalIdentityViewsContract('InMemoryVendorLegalIdentityViews', () => new InMemoryVendorLegalIdentityViews());
