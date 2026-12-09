import { ObservedAccount } from '../merchant/observed-account';

export type Registration = {
  vendorId: string;
  registrationId: string;
  accountToken: string;
};

export type AccountCreation = 'created' | 'refused';

export type PaymentAccount = ObservedAccount & { vendorId: string };

export abstract class PaymentAccounts {
  abstract createFor(registration: Registration): Promise<AccountCreation>;
  abstract find(accountId: string): Promise<PaymentAccount | undefined>;
}
