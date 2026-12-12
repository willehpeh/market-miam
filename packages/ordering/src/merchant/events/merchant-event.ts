import { PaymentAccountDetailsAwaited } from './payment-account-details-awaited';
import { PaymentAccountDetailsProvided } from './payment-account-details-provided';
import { PaymentAccountDisabled } from './payment-account-disabled';
import { PaymentAccountEnabled } from './payment-account-enabled';
import { PaymentAccountIssueDetected } from './payment-account-issue-detected';
import { PaymentAccountIssueResolved } from './payment-account-issue-resolved';
import { PaymentAccountRegistrationConfirmed } from './payment-account-registration-confirmed';
import { PaymentAccountRegistrationFailed } from './payment-account-registration-failed';
import { PaymentAccountRegistrationStarted } from './payment-account-registration-started';

export type MerchantEvent =
  | PaymentAccountRegistrationStarted
  | PaymentAccountRegistrationFailed
  | PaymentAccountRegistrationConfirmed
  | PaymentAccountEnabled
  | PaymentAccountDisabled
  | PaymentAccountIssueDetected
  | PaymentAccountIssueResolved
  | PaymentAccountDetailsAwaited
  | PaymentAccountDetailsProvided;
