import { Instant } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { CardPayments } from './card-payments';
import { PaymentAccountObserver } from './payment-account-observer';
import { Requirements } from './requirements';
import { Details, DetailsAwaited } from './details';
import { PaymentAccountId } from './payment-account-id';
import { RegistrationId } from './registration-id';

export class PaymentAccount {
  constructor(
    private readonly vendor: VendorId,
    private readonly registration: RegistrationId,
    private readonly account: PaymentAccountId,
    private readonly cardPayments: CardPayments,
    private readonly requirements: Requirements,
    private readonly details: Details = new DetailsAwaited(),
  ) {}

  vendorId(): VendorId {
    return this.vendor;
  }

  registrationId(): RegistrationId {
    return this.registration;
  }

  accountId(): PaymentAccountId {
    return this.account;
  }

  describeTo(observer: PaymentAccountObserver, observedAt: Instant): void {
    this.cardPayments.describeTo(observer, observedAt);
    this.requirements.describeTo(observer, observedAt);
    this.details.describeTo(observer, observedAt);
  }
}
