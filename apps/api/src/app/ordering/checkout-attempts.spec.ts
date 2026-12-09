import { beforeEach, describe, expect, it } from 'vitest';
import { Instant, StubClock } from '@market-miam/common';
import { CheckoutAttempts } from './checkout-attempts';
import { TooManyCheckoutAttemptsError } from './too-many-checkout-attempts.error';

describe('Checkout attempts', () => {
  const visitor = '203.0.113.7';
  let now: Instant;
  const clock = new StubClock(() => now);

  beforeEach(() => {
    now = new Instant('2026-12-09T10:00:00.000Z');
  });

  it('refuses a visitor past 60 attempts in ten minutes', () => {
    const attempts = new CheckoutAttempts(clock);
    Array.from({ length: 60 }).forEach(() => attempts.count(visitor));

    expect(() => attempts.count(visitor)).toThrow(TooManyCheckoutAttemptsError);
  });

  it('lets the visitor in again ten minutes after their first attempt', () => {
    const attempts = new CheckoutAttempts(clock);
    Array.from({ length: 60 }).forEach(() => attempts.count(visitor));

    now = now.plusMinutes(10);

    expect(() => attempts.count(visitor)).not.toThrow();
  });

  it('tells a refused visitor how many seconds until their window closes', () => {
    const attempts = new CheckoutAttempts(clock);
    Array.from({ length: 60 }).forEach(() => attempts.count(visitor));

    now = now.plusMinutes(4);

    expect(() => attempts.count(visitor)).toThrow(expect.objectContaining({ secondsToWait: 360 }));
  });

  it('rounds the seconds to wait up to a whole second', () => {
    const attempts = new CheckoutAttempts(clock);
    Array.from({ length: 60 }).forEach(() => attempts.count(visitor));

    now = new Instant('2026-12-09T10:04:00.500Z');

    expect(() => attempts.count(visitor)).toThrow(expect.objectContaining({ secondsToWait: 360 }));
  });
});
