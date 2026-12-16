import { PaymentAccountId } from './payment-account-id';
import { StartedRegistration } from './started-registration';
import { Url } from '@market-miam/common';
import { PaymentAccount } from './payment-account';

export type Registration = StartedRegistration & { businessUrl: Url };

export type AccountCreation = 'created' | 'refused';

export type Onboarding = { returnAddress: Url; refreshAddress: Url };

export abstract class PaymentAccounts {
  abstract createFor(registration: Registration): Promise<AccountCreation>;
  abstract read(accountId: PaymentAccountId): Promise<PaymentAccount>;
  abstract onboardingLinkFor(accountId: PaymentAccountId, onboarding: Onboarding): Promise<Url>;
  abstract dashboardLinkFor(accountId: PaymentAccountId): Promise<Url>;
}
