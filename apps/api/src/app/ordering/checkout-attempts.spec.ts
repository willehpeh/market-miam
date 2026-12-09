import { beforeEach, describe, expect, it } from 'vitest';
import { Instant, StubClock } from '@market-miam/common';
import { AttemptWindow } from './attempt-window';
import { CheckoutAttempts } from './checkout-attempts';
import { TooManyCheckoutAttemptsError } from './too-many-checkout-attempts.error';

describe('Checkout attempts, once a visitor has made 60 in ten minutes', () => {
  const visitor = '203.0.113.7';
  let now: Instant;
  let attempts: CheckoutAttempts;

  beforeEach(() => {
    now = new Instant('2026-12-09T10:00:00.000Z');
    attempts = new CheckoutAttempts(new StubClock(() => now));
    Array.from({ length: 60 }).forEach(() => attempts.count(visitor));
  });

  it('refuses their next attempt', () => {
    expect(() => attempts.count(visitor)).toThrow(TooManyCheckoutAttemptsError);
  });

  it('lets them in again ten minutes after their first attempt', () => {
    now = now.plusMinutes(10);

    expect(() => attempts.count(visitor)).not.toThrow();
  });

  it('tells them how many seconds until their window closes', () => {
    now = now.plusMinutes(4);

    expect(() => attempts.count(visitor)).toThrow(expect.objectContaining({ secondsToWait: 360 }));
  });

  it('rounds those seconds up to a whole second', () => {
    now = new Instant('2026-12-09T10:04:00.500Z');

    expect(() => attempts.count(visitor)).toThrow(expect.objectContaining({ secondsToWait: 360 }));
  });
});

describe('Checkout attempts', () => {
  it('drop a visitor’s window once it has closed', () => {
    let now = new Instant('2026-12-09T10:00:00.000Z');
    const windows = new Map<string, AttemptWindow>();
    const attempts = new CheckoutAttempts(new StubClock(() => now), windows);
    attempts.count('203.0.113.7');

    now = now.plusMinutes(10);
    attempts.count('198.51.100.4');

    expect([...windows.keys()]).toEqual(['198.51.100.4']);
  });
});
