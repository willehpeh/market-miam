import { LocalDate, LocalDateTime, LocalTime } from '@market-miam/common';
import { OpeningHours } from '../calendar/schedule/opening-hours';
import { Closure } from '../market-day/closure';

type Timed = { date: string; startTime?: string; endTime?: string };

function hoursOf(day: Timed): OpeningHours {
  return OpeningHours.from(day);
}

// The time a day opens, in the form the vendor's list sorts on (decision 25).
export function opensAt(day: Timed): string {
  return hoursOf(day).opening().value();
}

function wallClockOn(day: Timed, time: LocalTime): LocalDateTime {
  return new LocalDateTime(new LocalDate(day.date), time);
}

// A stand shut before its market opened was called off, not traded (decision 75) — the
// vendor never stood there, so the day is never finished, never judged, and never worth
// prompting about. Closing at 11h on a market that opened at 8h is the opposite fact, and
// still ends the day. The aggregate asks its own Closure the same question.
export function calledOff(day: Timed, closedAt?: string): boolean {
  const closure = closedAt ? Closure.at(new LocalTime(closedAt)) : Closure.none();
  return closure.calledOff(hoursOf(day));
}

export function startsAt(day: Timed): LocalDateTime {
  return wallClockOn(day, hoursOf(day).opening());
}

export function endsAt(day: Timed): LocalDateTime {
  return wallClockOn(day, hoursOf(day).closing());
}

// A market day lives until it ends, not until it starts — customers want the menu during
// the market, and a vendor plans the morning of. What a missing time means is OpeningHours'
// to say (decision 62).
export function notYetEnded(day: Timed, now: LocalDateTime): boolean {
  return now.isNotAfter(wallClockOn(day, hoursOf(day).closing()));
}

// Where now sits against this day, in one reading (decision 56). Two date words for the
// days either side, three market words for today. Clock truth only — nothing the vendor
// does moves it, which is what keeps it apart from `closed` and `absent`.
export type MarketDayPhase = 'future' | 'due' | 'trading' | 'over' | 'past';

// Where now stands against this day, and how long that has left. Computed here rather than
// inline in each handler: stamping it twice is how the list and the point lookup came to
// disagree about what a past day is, and one walk of the boundaries answers both questions,
// where deriving the countdown from the phase afterwards would put the same closing time in
// two places (decisions 56, 59). An untimed day's hours are NoHours, midnight to 23:59, so
// an untimed today reads as trading throughout.
export type MarketDayStanding = { phase: MarketDayPhase; nextPhaseInMs?: number };

export function standingOf(day: Timed, now: LocalDateTime): MarketDayStanding {
  const hours = hoursOf(day);
  if (!wallClockOn(day, LocalTime.startOfDay()).isNotAfter(now)) {
    return { phase: 'future' };
  }
  const endOfDay = wallClockOn(day, LocalTime.endOfDay());
  if (!now.isNotAfter(endOfDay)) {
    return { phase: 'past' };
  }
  const opening = wallClockOn(day, hours.opening());
  if (!opening.isNotAfter(now)) {
    return { phase: 'due', nextPhaseInMs: untilAfter(now, opening) };
  }
  const closing = wallClockOn(day, hours.closing());
  return now.isNotAfter(closing)
    ? { phase: 'trading', nextPhaseInMs: untilAfter(now, closing) }
    : { phase: 'over', nextPhaseInMs: untilAfter(now, endOfDay) };
}

// The clock reads whole minutes, so a phase runs through the whole minute of its boundary
// and the next one begins sixty seconds later — which is the moment the name promises.
// Counting to the boundary itself would say zero for that minute, and a timer set for zero
// re-asks instantly, gets zero again, and spins until the minute turns.
function untilAfter(now: LocalDateTime, boundary: LocalDateTime): number {
  return now.millisUntil(boundary) + 60_000;
}
