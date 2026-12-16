import { AccountToken, RegistrationId } from '../payment-accounts';

export type StartedRegistration = {
  vendorId: string;
  registrationId: RegistrationId;
  accountToken: AccountToken;
};
