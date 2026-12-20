# 0009. One event per command; vendor-scoped stream per aggregate

Date: 2026-05-02 · Status: Accepted · Amended 2026-11-15 by [0067](0067-stripe-notices-accounts-through-a-processor-payments-direct.md) — a Stripe notice's stream is named after Stripe's event, since no vendor is known when it arrives; amended 2026-12-20, below

## Context

The write side needs two conventions: how many events a command may produce,
and how event streams are keyed. Commands that emit several events blur what
actually happened and make consumers reason about partial sequences;
unscoped stream IDs would leave tenant isolation to query discipline.

## Decision

Each command raises exactly one event — the fact that occurred. Effects that
span multiple streams are the job of processors reacting to that event, not
of the command handler. Each aggregate instance gets its own stream, keyed by
vendor scope: `calendar-{vendorId}`, `catalogue-{vendorId}`,
`market-day-{date}-{vendorId}-{marketId}`.

## Consequences

- Events map one-to-one to user (or system) actions, keeping the log readable and
  consumers simple.
- Cross-stream workflows are explicit (event → processor → new command), and
  eventually consistent.
- Optimistic concurrency operates per aggregate instance, which is exactly
  the consistency boundary.
- Tenant isolation is structural: a vendor's state physically lives in
  streams named after them.

## Amendment, 2026-12-20: a fact and its consequence, in one append

A command may raise two events on its own stream, in one append, when the first is the fact and the second a
consequence that holds only sometimes. `OrderBook` does so for four of Stripe's notices: `PaymentRefunded` with
`OrderRefundedInFull` when the refund ends the order, `HoldReleased` with `OrderReleased`, `PaymentCapturedByHand`
with `OrderCapturedByHand`, `PaymentDisputed` with `OrderDisputed`. The append is atomic, so no consumer sees half a
sequence, which is what the rule protects; `closeByHand` refusing each unanswered order is the same shape.

Rejected: one event carrying the consequence as a field, each reader then branching on it where it now handles a
named fact; and a payment stream with a processor telling the order, which trades the pair for a window where the
payment and the order disagree, a processor that can stick, and a refund's ending decided away from the order's
state. Effects on another stream stay a processor's job.
