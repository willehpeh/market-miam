# The vendor's list: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 2, slice a, points here until it lands, then the code and its specs
hold what stays.

`FindTodaysOrders` answers each order's number, lines, total, time and name, its `status` always `awaiting-answer`,
from `OrderListProjection`, which follows `OrderPlaced` alone. It carries no order ID, which accepting and refusing,
already live, take, as will the stall's codeless hand-over; and no state, which item 3's every frame shows.

## Decisions (2026-12-16)

1. **A slice of its own, before the stall**, grilled before the stall's specs so neither's decisions reopen the
   other's, landing first. Rejected: folded into the stall, which doubles it and lands the migration with it; left
   to item 3, whose first screen can't start without it.
2. **The projection follows every order event**, a row per order holding its state, a poll one indexed read, as the
   plan's *Live updates* has it. Rejected: `FindTodaysOrders` reading the day's book on each poll, a stream loaded and
   decrypted every 5 seconds per vendor; the projection copying the book's rules.
3. **The book records three endings of its own**, in the same append as the payment fact, as `OrderRefundedInFull`
   beside `PaymentRefunded`: `OrderReleased` beside `HoldReleased` on an order still open, `OrderCapturedByHand`
   beside `PaymentCapturedByHand` on one still open and not accepted, `OrderDisputed` beside `PaymentDisputed` before
   collection. Every ending is then its own event: the list maps one event to one state, copying no rule, and item 5's
   emails have the facts. No new processor: those following the payment facts keep following them. Rejected:
   `OrderEndedBy…`, a second naming family beside `OrderRefundedInFull`, `OrderForfeitedByVendor` and
   `OrderWithdrawn`; `OrderLapsed`, wrong for a release the vendor made.
4. **The book reads those endings from the new events alone**: production's log holds no order event.
5. **The list answers `state` in the customer's query's words**: `awaiting-answer`, `accepted`, `paid`,
   `not-collected`, `collected`, `collected-without-code`, or an ending by its reason, the vendor app wording them.
   Rejected: keeping `status`, two names for one thing; words of the vendor's own, a second vocabulary.

Defaults: each row's `orderId`, as the routes name it; every placed order listed, ended ones included, hiding one
after *J’ai compris* the vendor app's, an order never placed left off; an order past its deadline `awaiting-answer`
until the sweep records it, within a minute, an acceptance then answering 409 `expired`; the view rebuilt by its
migration, clearing it and rewinding its checkpoint, as `0034` did the catalogue's.

## Specs

The book, in the use cases recording the payment facts (`test/src/ordering`)

1. a hold released on an order still open, accepted included, records `OrderReleased` beside `HoldReleased`
2. a hold released on an order already ended, or never placed, records no `OrderReleased`
3. a capture by hand on an order still open and not accepted records `OrderCapturedByHand` beside
   `PaymentCapturedByHand`
4. a capture by hand on an order already ended records no `OrderCapturedByHand`
5. a dispute before collection records `OrderDisputed` beside `PaymentDisputed`
6. a dispute after collection records no `OrderDisputed`

2, 4 and 6 pass early, nothing recording the endings yet: each is shown red by breaking its green, then restoring it.
The book's closures move onto the new events as a refactor under the existing specs.

The projection (`test/src/ordering/order-list`)

7. lists an order with its ID, `awaiting-answer`, replacing today's first spec
8. follows an order to `accepted`, `paid`, `not-collected`, `collected` and `collected-without-code`
9. follows an order to each ending: `refused`, `cancelled`, `expired`, `withdrawn`, `released`, `captured-by-hand`,
   `refused-by-closing`, `forfeited`, `refunded`, `disputed`

The store's contract, in memory and in Postgres (`order-list-views.contract.ts`)

10. keeps an order's latest state, by its ID

The api (`apps/api/src/app/ordering/todays-orders.spec.ts`)

11. lists each order with its ID and state

Then a wide refactor sweep.

## When it lands

An amendment to ADR 0067 for the three endings, and to ADR 0073 if the list's names change how they're cleared; the
code and its specs hold the rest. Delete this file and slice a from item 2, renumbering the rest.
