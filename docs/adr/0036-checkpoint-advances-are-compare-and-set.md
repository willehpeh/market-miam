# 0036. Checkpoint advances are compare-and-set; the checkpoint is a fencing token

Date: 2026-08-01 · Status: Accepted

## Context

The W3 finding: the checkpoint upsert accepted any value — including one lower
than the current position — and nothing prevented two writers from running the
same subscription concurrently. The two failure scenarios that made this High:

- **Concurrent instances.** Nothing conditions polling on identity, so every
  api instance polls every subscription. Steady state runs one instance, but
  Render's zero-downtime rollout overlaps old and new instances on **every
  deploy** — interleaved `read → handle → write` cycles could double-process
  events and move the checkpoint backwards.
- **The rebuild race.** `Subscriptions.rebuild()` reset the checkpoint while
  the background poller might be mid-poll. Because `loadFrom` decrypts PII at
  load time, an in-flight batch loaded *before* a crypto-shredding erasure
  could land plaintext rows *after* the rebuild's reset — and advance the
  checkpoint past them, so the replay never overwrote them. Silent success on
  a GDPR path.

Candidate fixes — an in-process mutex gating `poll()` against `rebuild()`, a
monotonic `WHERE position < EXCLUDED.position` guard, per-subscription
advisory locks — each closed one interleaving and left others open (the
monotonic guard, notably, never fires in the rebuild race: after reset-to-0
every stale write is a *forward* write).

## Decision

**Advancing a checkpoint requires naming the position you believe it holds.**
The port is `advance(from, to)`; the Postgres adapter compiles it to
`UPDATE … WHERE subscription_name = $1 AND position = $2`, and zero rows
updated throws `CheckpointConflictError`. `reset()` — used only by rebuild —
is the one unconditional write, returning the position to 0.

Because the advance runs inside the same per-event transaction as the
handler, a conflict rolls the handler's effects back with it. That single
property resolves every interleaving at the database, with no coordination
machinery:

- A poll in flight across a rebuild expects a pre-reset position; its next
  advance conflicts, its transaction — including any stale-plaintext view
  write — rolls back, and the retry re-reads from 0. The erasure race is
  closed regardless of timing, batch contents, or which instance polls.
- Two instances contending during a deploy overlap resolve per event: the
  loser's transaction rolls back, so each event's effects commit exactly once.
- Backwards moves are impossible by construction — exact-match is strictly
  stronger than a monotonic guard.

A conflict is an expected outcome, not a failure: `Subscriptions` logs it
quietly and lets the existing backoff retry re-read the checkpoint.

Rejected:

- **Per-consumer mutex (gate) around poll/rebuild** — closes the rebuild race
  on one instance only; deploy overlaps still race, leaving a "don't run an
  erasure mid-deploy" process rule. In-process locks cannot fence a second
  process.
- **Monotonic guard alone** — never fires in the rebuild race (stale writes
  after a reset are forward writes); prevents only the third-replay symptom.
- **Per-subscription advisory locks** — real ownership, but session-scoped
  locks demand a dedicated pinned connection with its own lifecycle, and
  prevention adds nothing CAS doesn't already give transactional consumers.
  Revisit only if per-event conflict contention ever becomes a measured
  problem.

## Consequences

- Deleting the `WHERE position = $2` clause, or downgrading `advance` back to
  an unconditional write, reopens W3 — the contract test "rejects an advance
  from a pre-reset position" pins the fencing behaviour in both adapters.
- Exactly-once holds for effects that live **inside** the per-event
  transaction. With ADR 0035 (appends join the ambient unit of work), that
  includes a processor's dispatched command appends: a conflict rolls back
  handler effects, appends, and checkpoint as one unit, so CAS contention —
  a rebuild, a deploy overlap — re-dispatches nothing. The two decisions
  compose: 0035 widens what the per-event transaction contains; this one
  decides who may commit it.
- **External side effects are the boundary of the guarantee.** An email or
  payment call cannot roll back, so CAS demotes it to at-least-once. The rule
  for the first processor that performs one: the effect must carry the
  idempotency key `${subscriptionName}:${event.id}` (event `id`s are minted
  once at append and immutable — exactly the stable identity a dedup key
  needs), sent to a provider that deduplicates. No outbox: the event log
  already is the durable intent record and the checkpoint already is the
  delivery cursor; a claims ledger keyed `(subscription_name, event_id)` is
  the fallback only for a keyless provider where duplicates genuinely hurt.
- Rebuild deliberately leaves the background poller running; post-reset polls
  contend benignly through the same CAS. If contention noise ever matters,
  pause the poker stream — but correctness no longer depends on it.

## Amendment (2026-12-28): ADR 0084

The fencing holds for both kinds. A projection's handler commits with the advance. A processor's outside calls run
before, with no transaction, and are not fenced; the commands it answers are sent in the transaction of the advance,
so a conflict rolls back everything they recorded.

## Amendment (2026-12-30): the cursor reads pages of its consumer's event types

`Events.loadFrom` is gone. The cursor asks `Events.page(eventTypes, after, limit)`: the events of its consumer's types
among the next 100 positions, with the position the read reached. It advances to each event inside that event's
handling, then to where the page read, and reads pages until one reads nothing further.

- The run of other events before a handled one no longer has an advance of its own: a page does not say where each
  run ends. When the handled event fails, the checkpoint stays before that run, which is read again and counts in the
  lag until the event passes. Rejected: a page answering the position before each event.
- A poll that found events makes one more read, which answers nothing; an idle poll still makes one. Rejected: a page
  that says whether it was full, a third member for an index read of no rows.
- The lookup of one event is `Events.at(position)`, which refuses an empty position with `NoEventAtPositionError`.
