import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { timer } from 'rxjs';
import { Sweep } from './sweep';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

describe('A sweep', () => {
  let sweep: Sweep;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    sweep.onApplicationShutdown();
    vi.useRealTimers();
  });

  it('makes its next pass a minute after a failed one, though it sweeps once a day', async () => {
    let passes = 0;
    const failingOnlyTheFirstTime = async () => {
      passes += 1;
      if (passes === 1) {
        throw new Error('the first pass fails');
      }
    };
    sweep = new Sweep('DailySweep', timer(0, DAY_MS), failingOnlyTheFirstTime);

    sweep.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(MINUTE_MS);

    expect(passes).toBe(2);
  });
});
