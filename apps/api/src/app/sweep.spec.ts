import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { timer } from 'rxjs';
import { Sweep } from './sweep';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

type JudgedSweep = Sweep & { status(): { state: 'well' | 'failing' } };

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

  describe('whose every pass fails', () => {
    let databaseIsDown: boolean;
    let judged: JudgedSweep;

    beforeEach(() => {
      databaseIsDown = true;
      const work = async () => {
        if (databaseIsDown) {
          throw new Error('database unreachable');
        }
      };
      judged = new Sweep('EveryMinute', timer(0, MINUTE_MS), work) as JudgedSweep;
      sweep = judged;
      sweep.onApplicationBootstrap();
    });

    it('is still well after four failed passes in a row, which a blip could cause', async () => {
      await vi.advanceTimersByTimeAsync(3 * MINUTE_MS);

      expect(judged.status().state).toBe('well');
    });

    it('is failing after five failed passes in a row', async () => {
      await vi.advanceTimersByTimeAsync(4 * MINUTE_MS);

      expect(judged.status().state).toBe('failing');
    });

    it('is well again after one clean pass', async () => {
      await vi.advanceTimersByTimeAsync(4 * MINUTE_MS);

      databaseIsDown = false;
      await vi.advanceTimersByTimeAsync(MINUTE_MS);

      expect(judged.status().state).toBe('well');
    });
  });
});
