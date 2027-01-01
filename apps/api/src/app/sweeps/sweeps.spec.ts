import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { asyncScheduler } from 'rxjs';
import { WorkInFlight } from '../shutdown/work-in-flight';
import { Cadence } from './cadence';
import { SWEEP_SCHEDULER } from './sweep-scheduler';
import { Sweeps } from './sweeps';

describe('Sweeps', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lets a pass in flight finish before the api has shut down, and starts no other', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [Sweeps, WorkInFlight, { provide: SWEEP_SCHEDULER, useValue: asyncScheduler }],
    }).compile();
    const app = moduleRef.createNestApplication();
    let passes = 0;
    let finishThePass: () => void = () => undefined;
    app.get(Sweeps).register('SlowSweep', Cadence.everyMinute(), () => {
      passes += 1;
      return new Promise((finish) => (finishThePass = () => finish([])));
    });
    await app.init();
    await vi.advanceTimersByTimeAsync(0);
    let shutDown = false;

    const shuttingDown = app.close().then(() => (shutDown = true));
    await vi.advanceTimersByTimeAsync(20_000);
    const shutDownMidPass = shutDown;
    finishThePass();
    await shuttingDown;
    await vi.advanceTimersByTimeAsync(60_000);

    expect(shutDownMidPass).toBe(false);
    expect(passes).toBe(1);
  });
});
