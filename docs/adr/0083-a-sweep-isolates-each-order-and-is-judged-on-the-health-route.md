# 0083. A sweep isolates each order and is judged on the health route

Date: 2026-12-27 · Status: Accepted

Builds on ADR 0050 (the health check) and ADR 0082 (a failing event set aside). Covers the api's four sweeps: orders
unanswered past their time, paid orders not collected at the day's end, customers' details erased, vendors' keys
shredded.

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
  `DayNotEnded`. Loading, the trading day and the save all fail per day by nature, so a day is not split further.
- **Nothing is set aside.** A failed order is tried again at the next pass. An order that never expires has no safe
  *Dismiss*: the only remedy is a fix, so a page is enough.
- **A sweep is built with its `Cadence`**, which holds its interval, a next pass a minute after one that failed whole,
  whatever the interval, and the judgement: failing after five failed passes in a row, silent once no pass has
  finished for the interval and 15 minutes. So every sweep pages about five minutes after it starts failing. Failures
  are counted per order or day, in memory: those of different orders never add up, as conflicts with a vendor
  answering would, and a restart begins again.
- **The health check answers 503 `sweep-failing`** while a sweep is failing or silent, after `stuck` and
  `events-set-aside`. The open route gives each sweep's name, state and counts; which order and why is an error span,
  `sweep failure` or `sweep pass failed`, with the error's type.
- **The sweeps tell time by one scheduler**, RxJS's own in production and a virtual one in the specs, where a minute
  passes and every sweep due runs. No token exists for a spec to fire one sweep.

## Consequences

- `withdraws-held-orders` reads the list of unanswered orders, which can be a moment behind, so an order placed as
  Stripe restricts a vendor can be missed there. It is left to expire at its answer time, which is now trustworthy: a
  failing expiry pages.
- A database outage mid-pass fails each remaining order on its own, each after the pool's timeout; a long pass drops
  the ticks behind it. Ending a pass early on an outage is not built.
- A projection bug that drops an order from a sweep's list is seen by nothing here: a watchdog reading the same list
  would not see it either.
