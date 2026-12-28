# 0084. A processor's handler runs outside any transaction, and is safe to repeat

Date: 2026-12-28 · Status: Draft, not landed: its second decision was reversed the same day
(`docs/PROCESSORS-OUTSIDE-TRANSACTIONS-SPECS.md`); to rewrite when the item lands

Builds on ADR 0015 (polling subscriptions) and ADR 0082 (a failing event set aside); amends ADR 0036 (the checkpoint
as a fencing token) and ADR 0037 (nested transactions) for processors.

## Context

A subscription ran each handler and its checkpoint's advance in one transaction. Eleven processors call Stripe, Brevo
or Auth0 in their handler, so each held a database connection for the length of the call, on a pool of ten: a slow
service could leave requests without a connection. No rollback could undo such a call, so the transaction protected
only the writes beside it.

## Decision

- **A processor's handler runs with no transaction; its checkpoint then advances in a short one.** A projection keeps
  its handler and its advance in one transaction. An event whose tries are spent is still set aside with its advance,
  in one transaction.
- **Every processor's handler is safe to repeat.** A handler runs again when the api stops between it and the
  advance, and whenever two instances handle one event, as the old and the new do at each deploy: the advance's
  compare-and-set no longer rolls the loser's writes back. Calls were never rolled back, so repeated calls at a deploy
  are older than this decision. The commands processors send meet aggregates that ignore a repeat; captures, releases,
  refunds and emails carry idempotency keys, a repeated capture and release checked on Stripe's sandbox.
- **A contract every processor's spec runs** handles each event type twice: the second time must not fail and must
  record nothing new. It fails for an event type with no example, and a tools' test refuses a processor whose spec
  does not run it. `Processor` is its own interface, its `handle` stating the rule in JSDoc, the one exception to the
  rule on comments.
- **Projection and processor share only the reading of the log from a checkpoint**, an `EventStoreCursor`. Each has
  its own subscription over one: a projection's owns the reset of a rebuild; a processor's owns the tries, setting
  aside and handling again. The registry holds the two apart and reads the kind once, where a consumer is built.
- ***Run again* follows the same rule**: the handler with no transaction, then the entry taken off the list.

## Consequences

- A processor's write happens at least once, where it happened exactly once. A new command that refused a repeat
  would fail its event seven times and set it aside, a page for something that succeeded: the contract is the guard.
- *Run again* whose handling succeeds and whose entry cannot then be taken off answers `failed` and keeps the entry;
  running it again is safe.
- Stripe replays a call made again with its idempotency key for 24 hours and refuses it after; a repeat comes within
  seconds, a *Run again* may not (`NEXT_BEHAVIOURS.md`).

## Rejected

- **A pool of the subscriptions' own**: needless once no call holds a connection.
- **A kind declared per processor**, the seven that only call running outside: eight would still hold a connection.
- **A processor answering its commands, or the work to commit, for the subscription to run with the advance**:
  exactly-once for writes that do not need it, at the price of every processor's contract.
- **A strategy given to one subscription**: projections and processors still mixed behind it, as `Tries.unlimited()`
  was.
- **An outbox**: a table, a sender and a second retry system.
- **A lease on the checkpoint**, so two instances never handle one event: until repeats at deploys are seen to matter.
