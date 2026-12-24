import { concatMap, EMPTY, map, merge, Observable, of, share, timer } from 'rxjs';
import { Checkpoints, Poke } from '@market-miam/event-sourcing';

const EVERYONE_EVERY_TICKS = 5;

// The wake policy for subscriptions: each emission is a Poke, which says whom it
// wakes. The private constructor is the invariant — a schedule is only expressible
// as one of the named policies below, so a profile cannot accidentally provide bare
// pokes and silently lose the backstop. The leading poke is each subscriber's own:
// Subscriptions owns teardown via takeUntil, and a retry relies on resubscription
// yielding a fresh one.
export class PollSchedule {
  private constructor(private readonly source: Observable<Poke>) {}

  // Pokes are the drive, the timer is the backstop — not the other way round.
  // LISTEN/NOTIFY (postgres) or on-append pokes (in-memory) carry every event: a
  // week of handler spans showed 4-275ms from commit to handler, against the
  // ~2.5min mean the timer alone would give. A dropped LISTEN reconnects and
  // fires its own catch-up poke, and the leading zero polls immediately on
  // startup, and a poke landing mid-poll queues one more poll after it, so what is
  // left for the timer is a poke that never arrives. Five minutes bounds that
  // without paying for 11.5k idle polls a day.
  static pokedWithBackstop(pokes: Observable<Poke>, backstopMs = 300_000): PollSchedule {
    return new PollSchedule(merge(timer(0, backstopMs).pipe(map(() => Poke.forEveryone())), pokes));
  }

  static pokedWithTicks(pokes: Observable<Poke>, checkpoints: Checkpoints, tickMs = 60_000): PollSchedule {
    const ticks = timer(tickMs, tickMs).pipe(
      concatMap((earlierTicks) =>
        (earlierTicks + 1) % EVERYONE_EVERY_TICKS === 0 ? of(Poke.forEveryone()) : PollSchedule.forThoseBehind(checkpoints),
      ),
      share(),
    );
    return new PollSchedule(merge(timer(0).pipe(map(() => Poke.forEveryone())), ticks, pokes));
  }

  private static forThoseBehind(checkpoints: Checkpoints): Promise<Poke> {
    return checkpoints.progress().then(
      (progress) => Poke.forThoseBehind(progress),
      () => Poke.forEveryone(),
    );
  }

  // No polling at all — the test harness drives projections explicitly via drain().
  static never(): PollSchedule {
    return new PollSchedule(EMPTY);
  }

  pokes(): Observable<Poke> {
    return this.source;
  }
}
