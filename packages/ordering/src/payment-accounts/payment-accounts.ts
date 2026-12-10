import { PaymentAccountId } from './payment-account-id';
import { RegistrationId } from './registration-id';
import { AccountToken } from './account-token';
import { PaymentAccount } from './payment-account';

export type Registration = {
  vendorId: string;
  registrationId: RegistrationId;
  accountToken: AccountToken;
};

export type AccountCreation = 'created' | 'refused';

export abstract class PaymentAccounts {
  abstract createFor(registration: Registration): Promise<AccountCreation>;
  abstract read(accountId: PaymentAccountId): Promise<PaymentAccount>;
}
