# The vendor's answer: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 2, slice a, points here until it lands, then the code and its specs
hold what stays.

`AcceptOrder`, `RefuseOrder` and `ExpireUnansweredOrders` are built in the package, each on the day's book (ADR 0067's
2026-12-13 amendment), as are `CapturesPayments`, `ReleasesHolds`, `RefundsPaymentsCapturedByHand`,
`WithdrawsHeldOrders` and the unanswered orders' projection with its in-memory view. None is registered in the api:
the vendor's only Ordering call is `GET /orders/today?market=`, neither the handlers, the processors nor the
projection is wired, nothing dispatches the expiry, and the view has no Postgres store.

## Decisions (2026-12-15)

1. **`POST /orders/today/:marketId/:orderId/acceptance` and `…/refusal`**, the vendor from the login, the date today
   in Paris by the server's clock, as the list reads today's orders. An order is for today by rule (2026-11-27) and
   the book refuses any answer past its deadline, so an app left open past the day's end reads `expired`, never a
   wrong day. The market stays: a book is one stream per vendor, market and day, and a vendor may trade at two
   markets on one date. Rejected: the market and date in full (`/markets/:marketId/days/:date/…`), a second shape
   beside the list's for a market past midnight already held for a trigger; the market in the body, or as a query
   parameter on a POST; finding the book from the order's ID through the order list view, a read model choosing the
   stream a command writes to, through each of today's books, one load per market and Market Days' schedule in a
   write path, or through the unanswered orders view, which drops an answered or expired order and so reads a late
   tap as unknown.
2. **A refused answer is a status the vendor app can read**: `UnknownOrderError` 404, another vendor's order
   included; `OrderAlreadyAcceptedError` 409 `{ refused: 'already-accepted' }`; `OrderClosedError` 409
   `{ refused: <its reason> }`, as Checkout's refusals answer `{ refused }`. A success answers 204, a repeat
   included. Rejected: 410 Gone for an order closed, which the vendor still sees, in a second body shape; leaving all
   three on the domain filter's 400, the reason only in a message.
3. **The expiry sweep stops a run at its first failure**, as built: the next minute starts again from the top, and
   the failure is an error span (`ExpireUnansweredOrders`, `command-dispatch-failed`) through the traced command
   gateway. A conflict with a vendor answering costs a minute; only a bug repeats, and the book refuses any answer
   past the deadline meanwhile. Rejected: each order expired on its own with a catch-all, for a case only a bug
   produces; a dead-letter queue, which a timer-driven command has no event to set aside for, and which on the
   processors would turn the stuck-subscription alert's freeze into a skipped capture (`docs/archive/DEFERRED.md`).
4. **The four processors are registered as they are**, each replaying production's history from position 0: no
   `OrderAccepted` exists, Stripe ends a second release or refund without effect, and a past `PaymentAccountDisabled`
   withdraws only orders awaiting an answer now, of which production holds none while the live client isn't
   ordering. Rejected: seeding a new processor's checkpoint at the head of the log, machinery the subscriptions don't
   have, for a deploy with nothing to replay.

Defaults: one filter per refusal on the orders controller, not global, so a payment webhook's `UnknownOrderError`
still goes unanswered for Stripe to retry; one filter for all three would choose the status by the error's class, and
one error answering its own status puts HTTP in Ordering (decided 2026-12-15, as `CheckoutController`'s filters); `UnansweredOrdersSweep` dispatching `ExpireUnansweredOrders` every minute from
boot, its ticks injected as `CustomerDetailsSweep`'s are; `PostgresUnansweredOrders`, table `unanswered_orders`
(`order_id` the key, `vendor_id`, `market_id`, `day`, `answer_by`), indexed by `answer_by` and by `vendor_id`, in
migration `0036`, wired in the Postgres persistence module, the in-memory view in the in-memory one; `VendorApi`
learns to accept and refuse an order (ADR 0064).

## Specs

Postgres (`test/src/ordering/postgres`)

1. `PostgresUnansweredOrders` held to the `UnansweredOrders` contract

The api, the vendor's answer (`apps/api/src/app/ordering/order-answers.spec.ts`)

2. records an order accepted, answering 204
3. records an order refused, answering 204
4. answers 404 to an answer on an order the book never placed, another vendor's included
5. answers 409 `{ refused: 'already-accepted' }` to refusing an order already accepted
6. answers 409 with the order's reason to an answer on an order closed (`expired`)

The api, what follows an answer

7. captures the hold of an order accepted (`CapturesPayments`)
8. releases the hold of an order refused (`ReleasesHolds`)
9. refunds a payment captured by hand (`RefundsPaymentsCapturedByHand`)
10. withdraws a vendor's orders awaiting an answer once their account stops taking payments (`WithdrawsHeldOrders`)
11. expires an order past its deadline within a minute, its hold then released (`UnansweredOrdersSweep`)

The book's rules behind 2 to 6 are held by the use cases' specs; these check the wiring (ADR 0064). `nx scenario api`
runs on Postgres and checks the view is wired there.

Preparation, in commits touching only fakes and spec setup: `VendorApi` accepts and refuses an order. Then a wide
refactor sweep.

## When it lands

An ADR only if building shows something hard to reverse; the code and its specs hold the rest. Delete this file and
slice a from item 2, renumbering the rest.
