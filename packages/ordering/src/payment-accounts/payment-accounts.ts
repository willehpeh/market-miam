import { ObservedAccount } from '../merchant/observed-account';
import { PaymentAccountId } from './payment-account-id';
import { RegistrationId } from './registration-id';

export type Registration = {
  vendorId: string;
  registrationId: RegistrationId;
  accountToken: string;
};

export type AccountCreation = 'created' | 'refused';

export type PaymentAccount = ObservedAccount & { vendorId: string };

export abstract class PaymentAccounts {
  abstract createFor(registration: Registration): Promise<AccountCreation>;
  abstract read(accountId: PaymentAccountId): Promise<PaymentAccount>;
}
