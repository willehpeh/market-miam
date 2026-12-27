import { Observable, SchedulerLike, timer } from 'rxjs';

const MINUTE_MS = 60 * 1000;
const FAILED_PASSES_IN_A_ROW_BEFORE_FAILING = 5;
const SILENCE_ALLOWED_PAST_THE_INTERVAL_MS = 15 * MINUTE_MS;

export class Cadence {
  private constructor(
    private readonly intervalMs: number,
    private readonly firstPassAfterMs: number,
  ) {}

  static everyMinute(): Cadence {
    return new Cadence(MINUTE_MS, 0);
  }

  static hourly(): Cadence {
    return new Cadence(60 * MINUTE_MS, 0);
  }

  static daily(): Cadence {
    return new Cadence(24 * 60 * MINUTE_MS, 0);
  }

  startingAfter(delayMs: number): Cadence {
    return new Cadence(this.intervalMs, delayMs);
  }

  ticks(scheduler: SchedulerLike): Observable<unknown> {
    return timer(this.firstPassAfterMs, this.intervalMs, scheduler);
  }

  retryAfterAFailedPass(scheduler: SchedulerLike): Observable<unknown> {
    return timer(MINUTE_MS, scheduler);
  }

  isFailingAfter(failedPassesInARow: number): boolean {
    return failedPassesInARow >= FAILED_PASSES_IN_A_ROW_BEFORE_FAILING;
  }

  isSilentAfter(msSinceLastPass: number): boolean {
    return msSinceLastPass >= this.intervalMs + SILENCE_ALLOWED_PAST_THE_INTERVAL_MS;
  }
}
