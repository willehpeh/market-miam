import { VendorInvited } from './vendor-invited';
import { VendorLegalIdentityProvided } from './vendor-legal-identity-provided';
import { VendorErased, VendorRegistered } from '@market-miam/vendors-published-language';
import { VendorAccountOpened } from './vendor-account-opened';
import { VendorSubdomainAssigned } from './vendor-subdomain-assigned';
import { VendorAccountClosed } from './vendor-account-closed';

export type VendorEvent = |
  VendorInvited |
  VendorRegistered |
  VendorLegalIdentityProvided |
  VendorErased |
  VendorAccountOpened |
  VendorSubdomainAssigned |
  VendorAccountClosed;
