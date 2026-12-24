# 0030. LISTEN/NOTIFY to poke the poller (low latency without a broker)

Date: 2026-07-05 · Status: Accepted · Amended 2026-12-24

## Context

ADR 0015 chose pull-based polling for post-commit event delivery and rejected a
message broker (keep the dependency surface to Postgres). Polling alone couples
delivery latency to the poll interval and imposes idle query load. Postgres's
LISTEN/NOTIFY offers low-latency push within the database we already run — no new
infrastructure. This extends ADR 0015; it does not supersede it.

## Decision

- An `AFTER INSERT ON events FOR EACH ROW` trigger fires `pg_notify('events','')`
  (post-commit, decoupled from the append code; empty payload — the notification
  is only a "poll now" poke).
- A dedicated long-lived pg connection (`PostgresNotifications`) runs `LISTEN
  events` and exposes an `Observable<void>` of pokes. The `Subscriptions` poller
  merges pokes with a timer: **NOTIFY drives latency; the timer is the safety-net
  backstop** for any poke missed while LISTEN is reconnecting.
- Reconnect is the risky part: backoff-reconnect, re-`LISTEN`, and **emit a
  catch-up poke on reconnect** (events may have landed during the gap). Keep the
  backstop interval short (5 s, not 30 s) until LISTEN is trusted — a broken
  LISTEN is invisible behind a long timer.
- The core is framework-free (in the package, publishing connection state on a
  `status` stream); a thin `apps/api` decorator adds the Nest lifecycle, logging,
  and OTel marker spans.

## Consequences

- Low delivery latency without a broker — stays within ADR 0015's single-Postgres
  spirit.
- Correctness never depends on NOTIFY: a missed or lagged notification only
  degrades latency; the poll backstop still delivers every event. Per-event
  "did we miss a notify?" detection was rejected as race-prone (false positives).
- Costs one extra dedicated Postgres connection — a connection-budget factor on
  small managed instances.
- Reconnect/re-LISTEN is covered by container tests (terminate the backend; assert
  recovery, no listener stacking, and the catch-up poke).

## Amendment (2026-12-24): a poke says whom it wakes

Every recorded event woke every subscription, 24 of them, each measuring its lag, loading the event and
advancing its checkpoint in a transaction of its own, handled or not. Measured on a throwaway Postgres, the whole
app taking sixty orders at three stalls: 36,840 statements, 4,320 polls and as many checkpoint rows written, 180
events times 24.

- **The notification carries the row's `event_type`** (migration 0041), and a `Poke` made from it wakes only the
  subscriptions whose handler subscribes to that type. Postgres delivers a transaction's identical notifications
  once, so events of one type appended together poke once. Rejected: the position in the payload, every
  notification then unique; the transaction's types gathered in one notification by a per-statement trigger.
- **A poke that names no type is for everyone**: the reconnect's catch-up, each subscriber's leading poke, and an
  empty notification, so the migration and the code deploy in either order.
- **A missed notification delays an event and cannot lose one**, as before: the log and the checkpoint decide what
  a poll finds. What is gone is the quick rescue by the next append of any type.
- **A tick every minute replaces the five-minute backstop.** It reads the log's head and every stored checkpoint
  in one statement (`Checkpoints`, answering a `Progress`) and pokes the subscriptions behind the head: those
  whose poke was missed, those that do not handle what was appended, and a projection whose rebuild stopped
  half way. The ticks are shared among the subscriptions, one read serving all; the leading poke stays each
  subscriber's own, for a failed poll's retry to poll at once. Rejected: remembering in memory how far each
  subscription read, a half-rebuilt projection then waiting for an event of its type; five minutes, a third of the fifteen a
  vendor has to answer; a short backstop for subscriptions labelled urgent.
- **Every fifth tick is for everyone**, so each subscription completes a poll at least every five minutes and the
  health route's fifteen minutes of silence (ADR 0050) keep their meaning. So is a tick whose read fails: the
  subscriptions then poll and fail as they did on the backstop, and an unreachable store still shows on the
  health route. Rejected: skipping that tick, the route then blind to the outage for up to five minutes.
- **The in-memory profile** pokes by type too, and keeps its one-second backstop for everyone.

Consequences. The same sixty orders cost 9,171 statements, 678 polls and 990 checkpoint rows written, with three
reads of the stored checkpoints: `npm run measure:subscriptions` counts them again
(`tools/subscriptions-cost/`). A subscription that does not handle an event passes it at the next tick, about
six statements once in a minute that had events, so the lag on its poll span reads up to a minute of events
where it read none. Statements were counted, not time: nothing here says how Render's Postgres answers.
Rejected as the larger designs: one reader handing events to the subscriptions; the views updated in the command's
transaction, their work under the lock that serializes appends and the processors left as they are; an outbox
written at append, the append knowing its subscribers. The last two are worth another look if the views' lag or
dead-lettering becomes the need.
