import {
  CardPayments,
  CardPaymentsDisabled,
  NothingDue,
  ObservePaymentAccount,
  PaymentAccount,
  PaymentAccountId,
  RegistrationId,
  Requirements,
} from '@market-miam/ordering';
import { VendorId } from '@market-miam/shared-kernel';
import { Instant } from '@market-miam/common';
import { PaymentAccountObserver } from '@market-miam/ordering';
import { TestDetectPaymentAccountUpdate } from '../detect-payment-account-update/test-data';
import { TestStartPaymentAccountRegistration } from '../start-payment-account-registration/test-data';

const OBSERVED_AT = '2026-11-16T09:01:00.000Z';

type Overrides = {
  registrationId?: string;
  accountId?: string;
  cardPayments?: CardPayments;
  requirements?: Requirements;
  details?: { describeTo(observer: PaymentAccountObserver, observedAt: Instant): void };
};

const AccountWithDetails = PaymentAccount as unknown as new (...facts: unknown[]) => PaymentAccount;

export class TestObservePaymentAccount {
  static valid(): ObservePaymentAccount {
    return this.with({});
  }

  static with(overrides: Overrides): ObservePaymentAccount {
    const registration = TestStartPaymentAccountRegistration.valid();
    const noticed = TestDetectPaymentAccountUpdate.valid();
    return new ObservePaymentAccount(
      new AccountWithDetails(
        new VendorId(registration.vendorId),
        new RegistrationId(overrides.registrationId ?? registration.registrationId),
        new PaymentAccountId(overrides.accountId ?? noticed.accountId),
        overrides.cardPayments ?? new CardPaymentsDisabled(),
        overrides.requirements ?? new NothingDue(),
        overrides.details,
      ),
      OBSERVED_AT,
    );
  }
}
