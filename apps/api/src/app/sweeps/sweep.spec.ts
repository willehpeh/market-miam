import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';
import { SpanStatusCode } from '@opentelemetry/api';
import { asyncScheduler } from 'rxjs';
import { Cadence } from './cadence';
import { registerSpanCapture } from '../testing/span-capture';
import { Sweep } from './sweep';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const EVERY_MINUTE = Cadence.everyMinute();
const DAILY = Cadence.daily();

class UnreadableBookError extends Error {
  override readonly name = 'UnreadableBookError';
  readonly code = 'book_unreadable';
}

const exporter = registerSpanCapture();

describe('A sweep', () => {
  let sweep: Sweep;

  beforeEach(() => {
    vi.useFakeTimers();
    exporter.reset();
  });

  afterEach(() => {
    sweep.stop();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('makes its next pass a minute after a failed one, though it sweeps once a day', async () => {
    let passes = 0;
    const failingOnlyTheFirstTime = async () => {
      passes += 1;
      if (passes === 1) {
        throw new Error('the first pass fails');
      }
      return [];
    };
    sweep = new Sweep('DailySweep', DAILY, asyncScheduler, failingOnlyTheFirstTime);

    sweep.start();
    await vi.advanceTimersByTimeAsync(MINUTE_MS);

    expect(passes).toBe(2);
  });

  it('makes one pass, not two, the minute after a failed one when it sweeps every minute', async () => {
    let passes = 0;
    const failingOnlyTheFirstTime = async () => {
      passes += 1;
      if (passes === 1) {
        throw new Error('the first pass fails');
      }
      return [];
    };
    sweep = new Sweep('EveryMinute', EVERY_MINUTE, asyncScheduler, failingOnlyTheFirstTime);

    sweep.start();
    await vi.advanceTimersByTimeAsync(MINUTE_MS);

    expect(passes).toBe(2);
  });

  describe('whose every pass fails', () => {
    let databaseIsDown: boolean;

    beforeEach(() => {
      databaseIsDown = true;
      const work = async () => {
        if (databaseIsDown) {
          throw new Error('database unreachable');
        }
        return [];
      };
      sweep = new Sweep('EveryMinute', EVERY_MINUTE, asyncScheduler, work);
      sweep.start();
    });

    it('is still well after four failed passes in a row, which a blip could cause', async () => {
      await vi.advanceTimersByTimeAsync(3 * MINUTE_MS);

      expect(sweep.status().state).toBe('well');
    });

    it('is failing after five failed passes in a row', async () => {
      await vi.advanceTimersByTimeAsync(4 * MINUTE_MS);

      expect(sweep.status().state).toBe('failing');
    });

    it('traces each pass that failed whole as an error, with why and how many in a row', async () => {
      await vi.advanceTimersByTimeAsync(MINUTE_MS);

      const failedPasses = exporter.getFinishedSpans().filter(({ name }) => name === 'sweep pass failed');
      expect(failedPasses.map(({ attributes }) => attributes)).toEqual([
        { 'sweep.name': 'EveryMinute', 'sweep.whole_passes_failed_in_a_row': 1, 'error.type': 'Error', 'exception.slug': 'sweep-pass-failed' },
        { 'sweep.name': 'EveryMinute', 'sweep.whole_passes_failed_in_a_row': 2, 'error.type': 'Error', 'exception.slug': 'sweep-pass-failed' },
      ]);
      expect(failedPasses.map(({ status }) => status.code)).toEqual([SpanStatusCode.ERROR, SpanStatusCode.ERROR]);
    });

    it('logs each pass that failed whole, with its cause', async () => {
      const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

      await vi.advanceTimersByTimeAsync(0);

      expect(logged.mock.calls).toEqual([['Sweep failed', expect.any(Error)]]);
    });

    it('is well again after one clean pass', async () => {
      await vi.advanceTimersByTimeAsync(4 * MINUTE_MS);

      databaseIsDown = false;
      await vi.advanceTimersByTimeAsync(MINUTE_MS);

      expect(sweep.status().state).toBe('well');
    });
  });

  describe('whose passes fail on some orders', () => {
    const THE_WHOLE_PASS = 'the whole pass';
    let failingAtEachPass: (string[] | typeof THE_WHOLE_PASS)[];

    const sweepFailingOn = (...atEachPass: (string[] | typeof THE_WHOLE_PASS)[]) => {
      failingAtEachPass = atEachPass;
      const work = async () => {
        const failing = failingAtEachPass.shift() ?? [];
        if (failing === THE_WHOLE_PASS) {
          throw new Error('database unreachable');
        }
        return failing.map((subject) => ({ subject, cause: new UnreadableBookError() }));
      };
      sweep = new Sweep('EveryMinute', EVERY_MINUTE, asyncScheduler, work);
      sweep.start();
    };

    it('is failing once the same order has failed five tries in a row', async () => {
      sweepFailingOn(['order-a'], ['order-a'], ['order-a'], ['order-a'], ['order-a']);

      await vi.advanceTimersByTimeAsync(4 * MINUTE_MS);

      expect(sweep.status().state).toBe('failing');
    });

    it('is well when five passes in a row each failed on a different order, as conflicts would', async () => {
      sweepFailingOn(['order-a'], ['order-b'], ['order-c'], ['order-d'], ['order-e']);

      await vi.advanceTimersByTimeAsync(4 * MINUTE_MS);

      expect(sweep.status().state).toBe('well');
    });

    it('counts an order from the start again once a pass no longer fails on it', async () => {
      sweepFailingOn(['order-a'], ['order-a'], ['order-a'], ['order-a'], ['order-b'], ['order-a']);

      await vi.advanceTimersByTimeAsync(5 * MINUTE_MS);

      expect(sweep.status().state).toBe('well');
    });

    it('logs each order a pass failed on, with its cause', async () => {
      const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      sweepFailingOn(['order-a', 'order-b']);

      await vi.advanceTimersByTimeAsync(0);

      expect(logged.mock.calls).toEqual([
        ['Sweep failed on order-a', expect.any(UnreadableBookError)],
        ['Sweep failed on order-b', expect.any(UnreadableBookError)],
      ]);
    });

    it('stays well while whole passes fail every other minute: each pass that finishes tried every order due', async () => {
      sweepFailingOn(
        THE_WHOLE_PASS, ['order-a'], THE_WHOLE_PASS, ['order-b'], THE_WHOLE_PASS, ['order-c'], THE_WHOLE_PASS, ['order-d'], THE_WHOLE_PASS, ['order-e'],
      );

      await vi.advanceTimersByTimeAsync(9 * MINUTE_MS);

      expect(sweep.status().state).toBe('well');
    });

    it('is failing once the same order has failed five tries in a row, a whole pass that failed between them being no try of it', async () => {
      sweepFailingOn(['order-a'], THE_WHOLE_PASS, ['order-a'], THE_WHOLE_PASS, ['order-a'], THE_WHOLE_PASS, ['order-a'], THE_WHOLE_PASS, ['order-a']);

      await vi.advanceTimersByTimeAsync(8 * MINUTE_MS);

      expect(sweep.status().state).toBe('failing');
    });

    it('traces each order a pass failed on as an error, with the order, the error’s type and code, and how many tries in a row', async () => {
      sweepFailingOn(['order-a'], ['order-a', 'order-b']);

      await vi.advanceTimersByTimeAsync(MINUTE_MS);

      const failures = exporter.getFinishedSpans().filter(({ name }) => name === 'sweep failure');
      expect(failures.map(({ attributes }) => attributes)).toEqual([
        { 'sweep.name': 'EveryMinute', 'sweep.subject': 'order-a', 'sweep.tries_failed_in_a_row': 1, 'error.type': 'UnreadableBookError', 'error.code': 'book_unreadable', 'exception.slug': 'sweep-failure' },
        { 'sweep.name': 'EveryMinute', 'sweep.subject': 'order-a', 'sweep.tries_failed_in_a_row': 2, 'error.type': 'UnreadableBookError', 'error.code': 'book_unreadable', 'exception.slug': 'sweep-failure' },
        { 'sweep.name': 'EveryMinute', 'sweep.subject': 'order-b', 'sweep.tries_failed_in_a_row': 1, 'error.type': 'UnreadableBookError', 'error.code': 'book_unreadable', 'exception.slug': 'sweep-failure' },
      ]);
      expect(failures.map(({ status }) => status.code)).toEqual([SpanStatusCode.ERROR, SpanStatusCode.ERROR, SpanStatusCode.ERROR]);
    });
  });

  describe('whose pass never finishes', () => {
    beforeEach(() => {
      const hanging = () => new Promise<never>(() => undefined);
      sweep = new Sweep('DailySweep', DAILY, asyncScheduler, hanging);
      sweep.start();
    });

    it('is still well a quarter of an hour past its interval, less a minute', async () => {
      await vi.advanceTimersByTimeAsync(DAY_MS + 14 * MINUTE_MS);

      expect(sweep.status().state).toBe('well');
    });

    it('is silent once no pass has finished for its interval and a quarter of an hour more', async () => {
      await vi.advanceTimersByTimeAsync(DAY_MS + 16 * MINUTE_MS);

      expect(sweep.status().state).toBe('silent');
    });
  });
});
