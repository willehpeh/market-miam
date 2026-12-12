import {
  PaymentAccountDisabled,
  PaymentAccountEnabled,
  PaymentAccountIssueDetected,
  PaymentAccountIssueResolved,
  PaymentAccountRegistrationConfirmed,
  PaymentAccountRegistrationFailed,
  PaymentAccountRegistrationStarted,
} from '@market-miam/ordering';
import { DomainEvent } from '@market-miam/event-sourcing';
import { TestStartPaymentAccountRegistration } from './start-payment-account-registration/test-data';
import { TestDetectPaymentAccountUpdate } from './detect-payment-account-update/test-data';

const registration = TestStartPaymentAccountRegistration.valid();
const noticed = TestDetectPaymentAccountUpdate.valid();

export const merchantStream = (vendorId = registration.vendorId): string => `ordering-merchant-${vendorId}`;

export const registrationStarted = (
  vendorId = registration.vendorId,
  overrides: Partial<PaymentAccountRegistrationStarted['payload']> = {},
): PaymentAccountRegistrationStarted => ({
  type: 'PaymentAccountRegistrationStarted',
  payload: {
    vendorId,
    registrationId: registration.registrationId,
    accountToken: registration.accountToken,
    startedAt: registration.startedAt,
    ...overrides,
  },
  version: 1,
});

export const registrationFailed = (
  vendorId = registration.vendorId,
  overrides: Partial<PaymentAccountRegistrationFailed['payload']> = {},
): PaymentAccountRegistrationFailed => ({
  type: 'PaymentAccountRegistrationFailed',
  payload: { vendorId, registrationId: registration.registrationId, failedAt: '2026-11-16T09:00:05.000Z', ...overrides },
  version: 1,
});

export const registrationConfirmed = (
  vendorId = registration.vendorId,
  overrides: Partial<PaymentAccountRegistrationConfirmed['payload']> = {},
): PaymentAccountRegistrationConfirmed => ({
  type: 'PaymentAccountRegistrationConfirmed',
  payload: {
    vendorId,
    registrationId: registration.registrationId,
    accountId: noticed.accountId,
    confirmedAt: '2026-11-16T09:01:00.000Z',
    ...overrides,
  },
  version: 1,
});

export const accountEnabled = (
  vendorId = registration.vendorId,
  overrides: Partial<PaymentAccountEnabled['payload']> = {},
): PaymentAccountEnabled => ({
  type: 'PaymentAccountEnabled',
  payload: { vendorId, enabledAt: '2026-11-16T09:01:00.000Z', ...overrides },
  version: 1,
});

export const accountDisabled = (
  vendorId = registration.vendorId,
  overrides: Partial<PaymentAccountDisabled['payload']> = {},
): PaymentAccountDisabled => ({
  type: 'PaymentAccountDisabled',
  payload: { vendorId, disabledAt: '2026-11-17T09:00:00.000Z', ...overrides },
  version: 1,
});

export const issueDetected = (
  vendorId = registration.vendorId,
  overrides: Partial<PaymentAccountIssueDetected['payload']> = {},
): PaymentAccountIssueDetected => ({
  type: 'PaymentAccountIssueDetected',
  payload: { vendorId, informationDueBy: '2026-12-01T00:00:00.000Z', detectedAt: '2026-11-16T09:01:00.000Z', ...overrides },
  version: 1,
});

export const issueResolved = (
  vendorId = registration.vendorId,
  overrides: Partial<PaymentAccountIssueResolved['payload']> = {},
): PaymentAccountIssueResolved => ({
  type: 'PaymentAccountIssueResolved',
  payload: { vendorId, resolvedAt: '2026-11-16T09:01:00.000Z', ...overrides },
  version: 1,
});

export const detailsAwaited = (
  vendorId = registration.vendorId,
  overrides: Partial<{ awaitedAt: string }> = {},
): DomainEvent<'PaymentAccountDetailsAwaited', { vendorId: string; awaitedAt: string }> => ({
  type: 'PaymentAccountDetailsAwaited',
  payload: { vendorId, awaitedAt: '2026-11-16T09:01:00.000Z', ...overrides },
  version: 1,
});

export const detailsProvided = (
  vendorId = registration.vendorId,
  overrides: Partial<{ providedAt: string }> = {},
): DomainEvent<'PaymentAccountDetailsProvided', { vendorId: string; providedAt: string }> => ({
  type: 'PaymentAccountDetailsProvided',
  payload: { vendorId, providedAt: '2026-11-16T09:01:00.000Z', ...overrides },
  version: 1,
});
