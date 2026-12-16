import { beforeEach, describe, expect, it } from 'vitest';
import { Instant, StubClock } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { CodeEntryAttempts } from './code-entry-attempts';
import { TooManyAttemptsError } from './too-many-attempts.error';

describe('Code entry attempts, once a vendor has made 20 in a minute', () => {
  const vendor = new VendorId('acme-bakery');
  let now: Instant;
  let attempts: CodeEntryAttempts;

  beforeEach(() => {
    now = new Instant('2026-12-09T10:00:00.000Z');
    attempts = new CodeEntryAttempts(new StubClock(() => now));
    Array.from({ length: 20 }).forEach(() => attempts.count(vendor));
  });

  it('refuses their next, saying how many seconds to wait', () => {
    now = new Instant('2026-12-09T10:00:15.000Z');

    expect(() => attempts.count(vendor)).toThrow(TooManyAttemptsError);
    expect(() => attempts.count(vendor)).toThrow(expect.objectContaining({ secondsToWait: 45 }));
  });

  it('lets them in again a minute after their first', () => {
    now = new Instant('2026-12-09T10:01:00.000Z');

    expect(() => attempts.count(vendor)).not.toThrow();
  });
});
