import {
  PaymentAccountDetailsAwaited,
  PaymentAccountDetailsProvided,
  PaymentAccountDisabled,
  PaymentAccountEnabled,
  PaymentAccountIssueDetected,
  PaymentAccountIssueResolved,
  PaymentAccountRegistrationConfirmed,
  PaymentAccountRegistrationFailed,
  PaymentAccountRegistrationStarted,
} from '@market-miam/ordering';
import { TestStartPaymentAccountRegistration } from './start-payment-account-registration/test-data';
import { TestDetectPaymentAccountUpdate } from './detect-payment-account-update/test-data';

const registration = TestStartPaymentAccountRegistration.valid();
const noticed = TestDetectPaymentAccountUpdate.valid();

export const merchantStream = (vendorId = registration.vendorId): string => `ordering-merchant-${vendorId}`;

export const registrationStarted = (
  overrides: Partial<PaymentAccountRegistrationStarted['payload']> = {},
): PaymentAccountRegistrationStarted => ({
  type: 'PaymentAccountRegistrationStarted',
  payload: {
    registrationId: registration.registrationId,
    accountToken: registration.accountToken,
    startedAt: registration.startedAt,
    ...overrides,
  },
  version: 1,
});

export const registrationFailed = (
  overrides: Partial<PaymentAccountRegistrationFailed['payload']> = {},
): PaymentAccountRegistrationFailed => ({
  type: 'PaymentAccountRegistrationFailed',
  payload: { registrationId: registration.registrationId, failedAt: '2026-11-16T09:00:05.000Z', ...overrides },
  version: 1,
});

export const registrationConfirmed = (
  overrides: Partial<PaymentAccountRegistrationConfirmed['payload']> = {},
): PaymentAccountRegistrationConfirmed => ({
  type: 'PaymentAccountRegistrationConfirmed',
  payload: {
    registrationId: registration.registrationId,
    accountId: noticed.accountId,
    confirmedAt: '2026-11-16T09:01:00.000Z',
    ...overrides,
  },
  version: 1,
});

export const accountEnabled = (
  overrides: Partial<PaymentAccountEnabled['payload']> = {},
): PaymentAccountEnabled => ({
  type: 'PaymentAccountEnabled',
  payload: { enabledAt: '2026-11-16T09:01:00.000Z', ...overrides },
  version: 1,
});

export const accountDisabled = (
  overrides: Partial<PaymentAccountDisabled['payload']> = {},
): PaymentAccountDisabled => ({
  type: 'PaymentAccountDisabled',
  payload: { disabledAt: '2026-11-17T09:00:00.000Z', ...overrides },
  version: 1,
});

export const issueDetected = (
  overrides: Partial<PaymentAccountIssueDetected['payload']> = {},
): PaymentAccountIssueDetected => ({
  type: 'PaymentAccountIssueDetected',
  payload: { informationDueBy: '2026-12-01T00:00:00.000Z', detectedAt: '2026-11-16T09:01:00.000Z', ...overrides },
  version: 1,
});

export const issueResolved = (
  overrides: Partial<PaymentAccountIssueResolved['payload']> = {},
): PaymentAccountIssueResolved => ({
  type: 'PaymentAccountIssueResolved',
  payload: { resolvedAt: '2026-11-16T09:01:00.000Z', ...overrides },
  version: 1,
});

export const detailsAwaited = (
  overrides: Partial<PaymentAccountDetailsAwaited['payload']> = {},
): PaymentAccountDetailsAwaited => ({
  type: 'PaymentAccountDetailsAwaited',
  payload: { awaitedAt: '2026-11-16T09:01:00.000Z', ...overrides },
  version: 1,
});

export const detailsProvided = (
  overrides: Partial<PaymentAccountDetailsProvided['payload']> = {},
): PaymentAccountDetailsProvided => ({
  type: 'PaymentAccountDetailsProvided',
  payload: { providedAt: '2026-11-16T09:01:00.000Z', ...overrides },
  version: 1,
});
