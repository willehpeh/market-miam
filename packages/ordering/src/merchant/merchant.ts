import { Aggregate } from '@market-miam/event-sourcing';
import { Instant, Url } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { RegistrationId } from '../payment-accounts/registration-id';
import { AccountToken } from '../payment-accounts/account-token';
import { Checkout, Payments } from '../payments/payments';
import { TradingDay } from '../order/trading-day';
import { MerchantAccount, NoAccount } from './merchant-account';
import { PaymentAccount } from '../payment-accounts/payment-account';
import { PaymentAccountObserver } from '../payment-accounts/payment-account-observer';
import { Onboarding, PaymentAccounts } from '../payment-accounts/payment-accounts';
import {
  MerchantEvent,
  PaymentAccountDisabled,
  PaymentAccountEnabled,
  PaymentAccountIssueDetected,
  PaymentAccountIssueResolved,
  PaymentAccountDetailsAwaited,
  PaymentAccountDetailsProvided,
  PaymentAccountRegistrationConfirmed,
  PaymentAccountRegistrationFailed,
  PaymentAccountRegistrationStarted,
} from './events';
import { DisabledAccount } from './connected-account';
import { ConfirmedRegistration, NoOpenRegistration, OpenRegistration, RegistrationState } from './registration-state';

export class Merchant extends Aggregate {
  private _registration: RegistrationState = new NoOpenRegistration();
  private readonly _registrationsMade = new Set<string>();
  private _currentAccount: MerchantAccount = new NoAccount();
  private _awaitingDetails = false;
  private readonly _observer: PaymentAccountObserver = {
    cardPaymentsEnabled: (observedAt) => {
      if (!this._currentAccount.takesCardPayments()) {
        this.raise(this.accountEnabled(observedAt));
      }
    },
    cardPaymentsDisabled: (observedAt) => {
      if (this._currentAccount.takesCardPayments()) {
        this.raise(this.accountDisabled(observedAt));
      }
    },
    informationDue: (dueBy, observedAt) => {
      if (this._currentAccount.takesCardPayments() && !this._currentAccount.hasIssue()) {
        this.raise(this.issueDetected(dueBy, observedAt));
      }
    },
    nothingDue: (observedAt) => {
      if (this._currentAccount.hasIssue()) {
        this.raise(this.issueResolved(observedAt));
      }
    },
    detailsAwaited: (observedAt) => {
      if (!this._awaitingDetails) {
        this.raise(this.detailsAwaited(observedAt));
      }
    },
    detailsProvided: (observedAt) => {
      if (this._awaitingDetails) {
        this.raise(this.detailsProvided(observedAt));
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

  startCheckout(checkout: Checkout, payments: Payments): Promise<Url> {
    return this._currentAccount.startCheckout(checkout, payments);
  }

  onboardingLink(onboarding: Onboarding, accounts: PaymentAccounts): Promise<Url> {
    return this._currentAccount.onboardingLink(onboarding, accounts);
  }

  dashboardLink(accounts: PaymentAccounts): Promise<Url> {
    return this._currentAccount.dashboardLink(accounts);
  }

  isPaidThrough(accountId: PaymentAccountId): boolean {
    return this._currentAccount.is(accountId);
  }

  tradingOn(day: TradingDay): TradingDay {
    return this._currentAccount.tradingOn(day);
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
      account.describeTo(this._observer, observedAt);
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
        this._currentAccount = new DisabledAccount(new PaymentAccountId(event.payload.accountId));
        this._awaitingDetails = true;
        break;
      case 'PaymentAccountEnabled':
        this._currentAccount = this._currentAccount.enabled();
        break;
      case 'PaymentAccountDisabled':
        this._currentAccount = this._currentAccount.disabled();
        break;
      case 'PaymentAccountIssueDetected':
        this._currentAccount = this._currentAccount.withIssueOpen();
        break;
      case 'PaymentAccountIssueResolved':
        this._currentAccount = this._currentAccount.withIssueResolved();
        break;
      case 'PaymentAccountDetailsAwaited':
        this._awaitingDetails = true;
        break;
      case 'PaymentAccountDetailsProvided':
        this._awaitingDetails = false;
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

  private detailsAwaited(awaitedAt: Instant): PaymentAccountDetailsAwaited {
    return {
      type: 'PaymentAccountDetailsAwaited',
      payload: { vendorId: this._id.value(), awaitedAt: awaitedAt.value() },
      version: 1,
    };
  }

  private detailsProvided(providedAt: Instant): PaymentAccountDetailsProvided {
    return {
      type: 'PaymentAccountDetailsProvided',
      payload: { vendorId: this._id.value(), providedAt: providedAt.value() },
      version: 1,
    };
  }
}
