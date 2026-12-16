# The day's end: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 2, slice a, points here until it lands, then the code and its specs
hold what stays.

The domain is built and specced in `test/src/ordering`: `EndUncollectedOrders` asks each day holding paid orders not
collected whether it has ended, its book recording `OrderNotCollected`, or `OrderForfeitedByVendor` when the day
stands closed by hand or the vendor is no longer scheduled on it; `RefundsForfeitedOrders` refunds a forfeited order,
one idempotency key per payment; `UncollectedOrdersProjection` keeps the view, `PostgresUncollectedOrders` stores it,
its contract run against both stores, its table from migration `0032`, applied in production. None of it is wired in
the api. The vendor's list already answers `not-collected` and `forfeited`.

## Decisions

Decided 2026-12-16:

1. **Two sweeps, staggered**: `UncollectedOrdersSweep` dispatches `EndUncollectedOrders` each minute on the shared
   `Sweep`, 30 seconds after `UnansweredOrdersSweep`'s ticks (`timer(30 s, 60 s)`), each stopping at its own first
   failure, so a day's end failing never holds back the expiries, nor the reverse. Rejected: one sweep for the day's
   clock dispatching both, a failure of the first skipping the second, or a catch per command, the catch-all rejected
   for the expiries; the two ticking in the same instant, harmless today but free to avoid.
2. **Replayed from 0**: the projection and `RefundsForfeitedOrders` read production's log from its start, as the
   processors before them did; production holds no order. Rejected: seeding their checkpoints at the log's head.
3. **No sampling yet, and no deadlines view yet**: each run asks every day holding paid orders not collected, about
   six reads a day and a minute, its spans the first cost to show at scale. Head-sampling the runs, as the polls are,
   drops the runs that end orders or fail with the idle ones, at the pilot the traces most worth reading. Code
   quality #10 now holds both: the runs head-sampled first, then the day's end, the expiries and the key's shredding
   as one view of deadlines, due-time indexed, when the day's-end sweep's spans show in Honeycomb's volume. Rejected:
   sampling now; the deadlines view now, speculative at one vendor, and a day's end that can move needing a re-arm
   written by a command handler.

Defaults: `UncollectedOrders` and `UncollectedOrdersStore` bound to `InMemoryUncollectedOrders` and
`PostgresUncollectedOrders` in the persistence modules, as the unanswered orders' are; the sweep's ticks behind a token
of its own, overridden in specs as `UNANSWERED_ORDERS_SWEEP_TICKS` is; `ForwardsMarketDayClosures`, already registered,
is what makes a day stand closed by hand on its book.

## Specs

The api (`apps/api/src/app/ordering/the-days-end.spec.ts`, through `VendorApi`, `TuesdayAtBelleville`, a `FakeClock`
moved past the end and the sweep's ticks driven by hand, as `order-holds.spec.ts` does)

1. a paid order not collected by the day's end is recorded not collected (`OrderNotCollected`) on the first sweep
   after it; the ticks' token declared in the spec file until the green, a token nobody provides overriding nothing,
   so the red fails on its assertion. Green: the store bound, the projection, `EndUncollectedOrdersHandler` and
   `UncollectedOrdersSweep` registered
2. a paid order on a day closed by hand, not reopened, is forfeited at the end, its payment refunded
   (`OrderForfeitedByVendor`, `payments.refundedPayments()`); the forfeit passes once 1 is green, so the red fails on
   the refund. Green: `RefundsForfeitedOrders` registered

Not written: an api row for a day reopened, a day not yet ended, or a vendor no longer scheduled, held by the use
case's specs; the stagger, a provider's value with no behaviour to assert; a run stopping at its first failure, the
shared `Sweep`'s; the Postgres store, its contract run against Postgres and its wiring booted by `nx scenario api`.

Then a wide refactor sweep.

## When it lands

An amendment to ADR 0067 beside its 2026-12-14 *The end*: the two sweeps, staggered, and the replay; the code and its
specs hold the rest. Delete this file and the slice from item 2, renumbering the rest.
