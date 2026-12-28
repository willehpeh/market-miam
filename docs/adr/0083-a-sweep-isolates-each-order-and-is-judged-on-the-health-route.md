# 0083. A sweep isolates each order and is judged on the health route

Date: 2026-12-27 · Status: Accepted

Builds on ADR 0050 (the health check) and ADR 0082 (a failing event set aside); amends ADR 0077 (a sweep's providers)
and reverses ADR 0067's rejection of expiring each order on its own, a catch-all then hiding a failure nothing
counted. Covers the api's four sweeps: orders unanswered past their time, paid orders not collected at the day's end,
customers' details erased, vendors' keys shredded.

## Context

The two order sweeps each looped over what was due, and one order that threw ended the pass: the same order was met
first a minute later, so every later order waited for as long as it failed. A failed pass was only a log line, the
erasures' too, so an order keeping a customer's money on hold, or personal data kept past its date, paged nobody.

## Decision

- **The sweeps stay.** Every durable way to act at a deadline ends as a poll for what is due, and a sweep's list comes
  from the events, so an answered order just leaves it. A delayed job per order would be a second record of each
  deadline; it is held for a trigger (`NEXT_BEHAVIOURS.md`).
- **The use case isolates, and answers what it could not do.** `ExpireUnansweredOrders` tries each order and answers
  the `OrderNotExpired`; `EndUncollectedOrders` tries each vendor's day, the order book's stream, and answers the
  `DayNotEnded`, each as the list gave it: the lists give plain rows, and a row is turned into its day and its order
  inside its own try, so a row that is wrong fails alone. Loading, the trading day and the save all fail per day by
  nature, so a day is not split further.
- **Nothing is set aside.** A failed order is tried again at the next pass. An order that never expires has no safe
  *Dismiss*: the only remedy is a fix, so a page is enough.
- **A sweep is registered with its `Cadence`**, which holds its interval, a next pass a minute after one that failed
  whole, whatever the interval, cancelled by any pass that ends first, and its silence: no pass ended, done or failed
  whole, for the interval and 15 minutes.
- **A sweep is failing after five failed tries in a row**, counted in memory, so a restart begins again. A streak
  counts tries: of the whole pass, when the list of what is due cannot be read, and of each order or day. A pass that
  gets through its list is a success of the whole pass, whatever failed in it; a whole pass that fails is no try of
  any order. Failures of different orders never add up, as conflicts with a vendor answering would. So a sweep whose
  passes all fail pages in about five minutes, and one order failing each time it is tried pages after five tries.
- **Whole passes failing every other minute never page here**: each pass that gets through its list tried every order
  due, so nothing waits more than a pass or two; the `sweep pass failed` spans and the logs show it.
- **The health check answers 503 `sweep-failing`** while a sweep is failing or silent, after `stuck` and
  `events-set-aside`. The open route gives each sweep's name, state and counts, the whole passes failed in a row apart
  from the orders or days failing at the last pass that got through its list and the longest of their streaks; which
  order and why is an error span, `sweep failure` or `sweep pass failed`, with the error's type and code, an order's
  with its vendor's day; each is logged too.
- **The sweeps tell time by one scheduler**, RxJS's own in production and a virtual one in the specs, where a minute
  passes and every sweep due runs. No token exists for a spec to fire one sweep.

## Consequences

- A sweep hung in a pass shows only by its silence: after 16 minutes for the order sweeps, 75 minutes for the
  customers' details, 24 hours and 15 minutes for the keys, each counted again from a restart.
- The health check answers one status, so an event left set aside hides a sweep that starts failing after it, as it
  hides a second event (ADR 0082): nothing new is sent while the route already answers 503.
- An hourly or daily sweep that answered failures, none does, would be tried again only at its interval: the retry
  after a minute follows a whole pass that failed.
- The sweeps start with `SweepsModule`, before the command handlers are registered; their first tick comes a timer
  later, after every synchronous hook. A hook that awaited before then would fail the first passes, tried again a
  minute later.

- `withdraws-held-orders` reads the list of unanswered orders, which can be a moment behind, so an order placed as
  Stripe restricts a vendor can be missed there. It is left to expire at its answer time, which is now trustworthy: a
  failing expiry pages.
- A database outage mid-pass fails each remaining order on its own, each after the pool's timeout; a long pass drops
  the ticks behind it. Ending a pass early on an outage is not built.
- A projection bug that drops an order from a sweep's list is seen by nothing here: a watchdog reading the same list
  would not see it either.
