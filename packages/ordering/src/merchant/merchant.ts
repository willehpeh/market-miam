import { Aggregate } from '@market-miam/event-sourcing';
import { Instant } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { RegistrationId } from '../payment-accounts/registration-id';
import { AccountToken } from '../payment-accounts/account-token';
import { Checkout, Payments } from '../payments/payments';
import { MerchantAccount, NoAccount } from './merchant-account';
import { PaymentAccount } from '../payment-accounts/payment-account';
import { PaymentAccountRecord } from '../payment-accounts/payment-account-record';
import {
  MerchantEvent,
  PaymentAccountDisabled,
  PaymentAccountEnabled,
  PaymentAccountIssueDetected,
  PaymentAccountIssueResolved,
  PaymentAccountRegistrationConfirmed,
  PaymentAccountRegistrationFailed,
  PaymentAccountRegistrationStarted,
} from './events';
import { CurrentAccount } from './current-account';
import { ConfirmedRegistration, NoOpenRegistration, OpenRegistration, RegistrationState } from './registration-state';

export class Merchant extends Aggregate {
  private _registration: RegistrationState = new NoOpenRegistration();
  private readonly _registrationsMade = new Set<string>();
  private _currentAccount: MerchantAccount = new NoAccount();
  private readonly _record: PaymentAccountRecord = {
    enableCardPayments: (observedAt) => {
      if (!this._currentAccount.takesCardPayments()) {
        this.raise(this.accountEnabled(observedAt));
      }
    },
    disableCardPayments: (observedAt) => {
      if (this._currentAccount.takesCardPayments()) {
        this.raise(this.accountDisabled(observedAt));
      }
    },
    openIssue: (informationDueBy, observedAt) => {
      if (this._currentAccount.takesCardPayments() && !this._currentAccount.hasIssue()) {
        this.raise(this.issueDetected(informationDueBy, observedAt));
      }
    },
    resolveIssue: (observedAt) => {
      if (this._currentAccount.hasIssue()) {
        this.raise(this.issueResolved(observedAt));
      }
    },
  };

  constructor(private readonly _id: VendorId) {
    super();
  }

  startPaymentAccountRegistration(registrationId: RegistrationId, accountToken: AccountToken, startedAt: Instant) {
    if (this._registrationsMade.has(registrationId.value())) {
      return;
    }
    this._registration.allowNewRegistration();
    this.raise(this.registrationStarted(registrationId, accountToken, startedAt));
  }

  startCheckout(checkout: Checkout, payments: Payments): Promise<string> {
    return this._currentAccount.startCheckout(checkout, payments);
  }

  isPaidThrough(accountId: PaymentAccountId): boolean {
    return this._currentAccount.is(accountId);
  }

  failPaymentAccountRegistration(registrationId: RegistrationId, failedAt: Instant) {
    if (this._registration.isOpen(registrationId)) {
      this.raise(this.registrationFailed(registrationId, failedAt));
    }
  }

  observePaymentAccount(account: PaymentAccount, observedAt: Instant) {
    if (this._registration.isOpen(account.registrationId())) {
      this.raise(this.registrationConfirmed(account.registrationId(), account.accountId(), observedAt));
    }
    if (this._currentAccount.is(account.accountId())) {
      account.recordOn(this._record, observedAt);
    }
  }

  apply(event: MerchantEvent): void {
    switch (event.type) {
      case 'PaymentAccountRegistrationStarted':
        this._registrationsMade.add(event.payload.registrationId);
        this._registration = new OpenRegistration(new RegistrationId(event.payload.registrationId));
        break;
      case 'PaymentAccountRegistrationFailed':
        this._registration = new NoOpenRegistration();
        break;
      case 'PaymentAccountRegistrationConfirmed':
        this._registration = new ConfirmedRegistration();
        this._currentAccount = new CurrentAccount(new PaymentAccountId(event.payload.accountId));
        break;
      case 'PaymentAccountEnabled':
        this._currentAccount.enable();
        break;
      case 'PaymentAccountDisabled':
        this._currentAccount.disable();
        break;
      case 'PaymentAccountIssueDetected':
        this._currentAccount.openIssue();
        break;
      case 'PaymentAccountIssueResolved':
        this._currentAccount.resolveIssue();
        break;
    }
  }

  private registrationStarted(registrationId: RegistrationId, accountToken: AccountToken, startedAt: Instant): PaymentAccountRegistrationStarted {
    return {
      type: 'PaymentAccountRegistrationStarted',
      payload: { vendorId: this._id.value(), registrationId: registrationId.value(), accountToken: accountToken.value(), startedAt: startedAt.value() },
      version: 1,
    };
  }

  private registrationFailed(registrationId: RegistrationId, failedAt: Instant): PaymentAccountRegistrationFailed {
    return {
      type: 'PaymentAccountRegistrationFailed',
      payload: { vendorId: this._id.value(), registrationId: registrationId.value(), failedAt: failedAt.value() },
      version: 1,
    };
  }

  private registrationConfirmed(
    registrationId: RegistrationId,
    accountId: PaymentAccountId,
    confirmedAt: Instant,
  ): PaymentAccountRegistrationConfirmed {
    return {
      type: 'PaymentAccountRegistrationConfirmed',
      payload: { vendorId: this._id.value(), registrationId: registrationId.value(), accountId: accountId.value(), confirmedAt: confirmedAt.value() },
      version: 1,
    };
  }

  private accountEnabled(enabledAt: Instant): PaymentAccountEnabled {
    return {
      type: 'PaymentAccountEnabled',
      payload: { vendorId: this._id.value(), enabledAt: enabledAt.value() },
      version: 1,
    };
  }

  private accountDisabled(disabledAt: Instant): PaymentAccountDisabled {
    return {
      type: 'PaymentAccountDisabled',
      payload: { vendorId: this._id.value(), disabledAt: disabledAt.value() },
      version: 1,
    };
  }

  private issueDetected(informationDueBy: string, detectedAt: Instant): PaymentAccountIssueDetected {
    return {
      type: 'PaymentAccountIssueDetected',
      payload: { vendorId: this._id.value(), informationDueBy, detectedAt: detectedAt.value() },
      version: 1,
    };
  }

  private issueResolved(resolvedAt: Instant): PaymentAccountIssueResolved {
    return {
      type: 'PaymentAccountIssueResolved',
      payload: { vendorId: this._id.value(), resolvedAt: resolvedAt.value() },
      version: 1,
    };
  }
}
