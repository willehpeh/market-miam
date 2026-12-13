import { PaymentAccountId } from './payment-account-id';
import { RegistrationId } from './registration-id';
import { AccountToken } from './account-token';
import { Url } from '@market-miam/common';
import { PaymentAccount } from './payment-account';

export type Registration = {
  vendorId: string;
  registrationId: RegistrationId;
  accountToken: AccountToken;
  businessUrl: Url;
};

export type AccountCreation = 'created' | 'refused';

export type Onboarding = { returnAddress: Url; refreshAddress: Url };

export abstract class PaymentAccounts {
  abstract createFor(registration: Registration): Promise<AccountCreation>;
  abstract read(accountId: PaymentAccountId): Promise<PaymentAccount>;
  abstract onboardingLinkFor(accountId: PaymentAccountId, onboarding: Onboarding): Promise<Url>;
  abstract dashboardLinkFor(accountId: PaymentAccountId): Promise<Url>;
}
