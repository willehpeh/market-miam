import { AccountToken } from './account-token';
import { RegistrationId } from './registration-id';

export type StartedRegistration = {
  vendorId: string;
  registrationId: RegistrationId;
  accountToken: AccountToken;
};
