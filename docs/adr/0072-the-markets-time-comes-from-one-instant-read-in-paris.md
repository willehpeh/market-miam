# 0072. The market's date and time come from one instant, read in Paris

Date: 2026-11-30 · Status: Accepted, amended 2026-12-08

Amends ADRs 0013 and 0027.

## Context

ADR 0013 gave the domain a `Clock` answering `today()`, and ADR 0027 made that the
vendor's local calendar date, with the host's local time standing in for the vendor's:
`DateClock.today()` read the host's date, and `render.yaml` set `TZ=Europe/Paris` so the
host's date was Paris's. Live mode then needed the time of day at the market, and
formatted `Clock.now()` in `Europe/Paris` itself, in Market Days' `parisWallClock`.

So Paris time had two sources. The market day, the selling record and Ordering's
checkout read the host's date; the market-day commands and the phase queries read the
moment formatted in Paris; the upcoming and unrated days read both, in one query. On a
host whose zone was not Paris, the two disagreed for an hour or two after Paris midnight,
refusing a vendor's sold-out as not today and quoting a customer yesterday's trading day.
Every fake clock set `today` and `now` separately, free to describe a moment that cannot
exist, and ADR 0027's "per-vendor time zones change only `DateClock`" no longer held.

## Decision

A `Clock` answers only the moment, `now()`. Where that moment falls at the market is
`Instant.inParis()`'s to say: a wall-clock reading whose `date()` is today and whose
`time()` stamps what a vendor does. `Europe/Paris` is written once, there, as the single
region's calendar constant. Market Days and Ordering both read it, and the api no longer
sets its host's zone.

## Consequences

- One instant answers every reading of the market's date and time, so they cannot
  disagree, and a fake clock sets one thing.
- The host's zone no longer matters; the specs run in `America/New_York` to keep it so.
- A market with a zone of its own changes `inParis()` into a reading in that zone, and
  each caller into one that knows its market's zone.
- The apps keep their own reading of today, in the vendor's and customer's browsers.

## Amendment, 2026-12-08

`Clock` also offers `todayInParis()`, which is `now().inParis().date()` and nothing more: one
instant still answers every reading, and a fake clock (`StubClock`) still sets only `now()`. It
names Paris where the eight callers that read today used to spell the chain out, so a market with
a zone of its own still finds each of them.
