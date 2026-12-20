# 0079. A child entity of an aggregate decides and holds its events; the root raises them

Date: 2026-12-20 · Status: Accepted

Builds on ADR 0009 (one event per command, amended 2026-12-20) and ADR 0008 (no accessors).

## Context

`OrderBook` had grown to 612 lines. It read each order's state, decided for it and wrote its event, and it kept the
payments' bookkeeping beside the orders. The payment's language and the order's each read as a unit, but their
rules span both in one instant: a refund ends an order only while it is collectable, a payment is taken only for an
accepted order, a handover is refused for a refunded one. So neither is an aggregate of its own.

## Decision

An aggregate is its root and the child entities within its boundary. A child entity holds its own state, decides its
own facts and builds their events, which it keeps until the root reads them:

- a child entity's commands answer nothing; `raisedEvents()` reads what it decided and `purgeRaisedEvents()` empties it;
- the root, the only object that can raise, raises each of a child's events straight after telling it, then purges;
- raising applies, and the root's `apply` passes each event to the child that owns it, so a child's state changes
  only through `apply`, on a command and on rehydration alike;
- the root keeps what spans its children: the day's own facts, an order's number, a code no other order uses, and the
  order in which a fact and its consequence are raised.

`OrderBook` has two kinds of child entity: `PaymentLedger`, one per book, for what Stripe says of a payment, and
`PlacedOrder`, one per order. Both implement `OrderBookChildEntity`.

A checkout whose order was refused still has a payment, so the book keeps an `UnplacedOrder` for it. It and
`PlacedOrder` implement `CheckedOutOrder`, and the book sends a payment's consequence without knowing which kind
receives it.

## Consequences

- One stream, one append, one order of events: nothing is eventually consistent inside the book.
- A child entity can be read and tested alone, though the use-case specs through the book remain the specs.
- A root that tells a child and forgets to raise from it loses the event; `raiseFrom` is the one place that reads
  and purges.
- If a child's rules ever stop spanning the others, it is already the seam along which a stream of its own would be
  cut.

## Rejected

- **A payment stream with a processor telling the order.** A window where the payment and the order disagree, a
  processor that can stick, and a refund's ending decided away from the order's state (ADR 0009's amendment).
- **Handing the child a function that raises.** The child would call back into the root that owns it.
- **A child's command answering its events.** Commands would answer values.
- **The root merging a child's list into its own when asked.** Two lists hold no order between them, and the root
  must apply a child's events as well.
- **An object that only builds the book's events.** It moves lines and leaves the book deciding for its children.
