import { VendorId } from '@market-miam/shared-kernel';
import { AccountToken } from './account-token';
import { RegistrationId } from './registration-id';

export type StartedRegistration = {
  vendorId: VendorId;
  registrationId: RegistrationId;
  accountToken: AccountToken;
};
