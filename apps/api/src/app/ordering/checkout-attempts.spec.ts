import { describe, expect, it } from 'vitest';
import { Clock, Instant, StubClock } from '@market-miam/common';

class TooManyCheckoutAttemptsError extends Error {}

class CheckoutAttempts {
  constructor(private readonly clock: Clock) {}

  count(visitor: string): void {
    void visitor;
  }
}

describe('Checkout attempts', () => {
  const clock = new StubClock(() => new Instant('2026-12-09T10:00:00.000Z'));

  it('refuses a visitor past 60 attempts in ten minutes', () => {
    const attempts = new CheckoutAttempts(clock);
    Array.from({ length: 60 }).forEach(() => attempts.count('203.0.113.7'));

    expect(() => attempts.count('203.0.113.7')).toThrow(TooManyCheckoutAttemptsError);
  });
});
