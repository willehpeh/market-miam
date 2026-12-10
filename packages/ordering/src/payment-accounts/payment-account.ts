import { Instant } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { CardPayments } from '../merchant/card-payments';
import { PaymentAccountRecord } from '../merchant/payment-account-record';
import { Requirements } from '../merchant/requirements';
import { PaymentAccountId } from './payment-account-id';
import { RegistrationId } from './registration-id';

export class PaymentAccount {
  constructor(
    private readonly vendor: VendorId,
    private readonly registration: RegistrationId,
    private readonly account: PaymentAccountId,
    private readonly cardPayments: CardPayments,
    private readonly requirements: Requirements,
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

  recordOn(record: PaymentAccountRecord, observedAt: Instant): void {
    this.cardPayments.recordOn(record, observedAt);
    this.requirements.recordOn(record, observedAt);
  }
}
