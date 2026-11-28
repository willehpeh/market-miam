import { describe, expect, it } from 'vitest';
import { RetryBackoff } from './retry-backoff';

describe('RetryBackoff', () => {
  it('waits a second after the first failure', () => {
    expect(new RetryBackoff().after(1)).toBe(1000);
  });
});
