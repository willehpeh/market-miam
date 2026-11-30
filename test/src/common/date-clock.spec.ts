import { describe, expect, it } from 'vitest';
import { DateClock, Instant } from '@market-miam/common';

describe('DateClock', () => {
  const clock = new DateClock();

  it('reads the current instant from the system clock', () => {
    const before = Date.now();
    const instant = clock.now();
    const after = Date.now();

    expect(instant).toBeInstanceOf(Instant);
    const millis = new Date(instant.value()).getTime();
    expect(millis).toBeGreaterThanOrEqual(before);
    expect(millis).toBeLessThanOrEqual(after);
  });
});
