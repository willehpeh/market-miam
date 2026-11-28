import { describe, expect, it } from 'vitest';
import { RetryBackoff } from './retry-backoff';

describe('RetryBackoff', () => {
  it('waits a second after the first failure', () => {
    expect(new RetryBackoff().after(1)).toBe(1000);
  });

  it('doubles the wait with each consecutive failure', () => {
    const backoff = new RetryBackoff();

    expect([2, 3, 4].map((failures) => backoff.after(failures))).toEqual([2000, 4000, 8000]);
  });
});
