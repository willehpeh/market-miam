import { Clock } from './clock';
import { Instant } from './instant';

/**
 * The real system clock. Reads `now` from the host's clock; where that moment falls in
 * Paris is `Instant.inParis()`'s to say, whatever the host's time zone.
 * Reference implementation of the {@link Clock} port; swap for a fixed clock
 * in tests for deterministic time.
 */
export class DateClock implements Clock {
  now(): Instant {
    return new Instant(new Date().toISOString());
  }
}
