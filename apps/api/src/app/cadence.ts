import { Observable, timer } from 'rxjs';

const MINUTE_MS = 60 * 1000;
const FAILED_PASSES_IN_A_ROW_BEFORE_FAILING = 5;
const SILENCE_ALLOWED_PAST_THE_INTERVAL_MS = 15 * MINUTE_MS;

export class Cadence {
  private constructor(
    private readonly intervalMs: number,
    private readonly firstPassAfterMs: number,
  ) {}

  static every(intervalMs: number): Cadence {
    return new Cadence(intervalMs, 0);
  }

  startingAfter(delayMs: number): Cadence {
    return new Cadence(this.intervalMs, delayMs);
  }

  ticks(): Observable<unknown> {
    return timer(this.firstPassAfterMs, this.intervalMs);
  }

  retryAfterAFailedPass(): Observable<unknown> {
    return timer(MINUTE_MS);
  }

  isFailingAfter(failedPassesInARow: number): boolean {
    return failedPassesInARow >= FAILED_PASSES_IN_A_ROW_BEFORE_FAILING;
  }

  isSilentAfter(msSinceLastPass: number): boolean {
    return msSinceLastPass >= this.intervalMs + SILENCE_ALLOWED_PAST_THE_INTERVAL_MS;
  }
}
