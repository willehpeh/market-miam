# The realistic scenarios: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 6 points here until it lands, then the scenarios hold what stays.

## Decisions

Decided 2026-12-16:

1. **Four scenarios, a story each**: a vendor's life, kept as it is; a market day; a day closed by hand; a
   registration's troubles. Rejected: one life in one `it`, a failure hiding everything after it.
2. **`VendorTakingOrders`**, in `apps/api/src/app/testing/`, onboards a vendor on production's wiring, from the
   operator's invitation to a storefront taking payments, and stops there: each story plans its own markets.
   Rejected: *onboarded vendor*, Stripe's onboarding being one of its steps; *trading vendor*, vague on payments.
3. **Time is faked at `bootProductionApp`**, `Clock` overridden by each scenario's `FakeClock`, as sign-in,
   Cloudinary and the migrations are. Rejected: a clock set from the environment, a setting production must never
   have, and one that can't move week to week.
4. **Each sweep ticked by hand**, its ticks a `Subject` the scenario drives after moving the clock. Rejected: the real
   timers, a minute and more per tick and the outcome on timing; ticks derived from the fake clock, a scheduler for
   tests.
5. **`FakeStripe` sends the payment's, the hold's and the refund's notices itself**, as Stripe would, as it already
   does the account's and the checkout's. Rejected: each scenario sending them through `StripeDelivery`, every story
   knowing Stripe's protocol. Unverified: the fake refunds `succeeded` at once, where the sandbox may start a card
   refund `pending`.
6. **Three vendors in parallel in the market day**, their customers' checkouts, answers and codes sent with
   `Promise.all` against one app on Postgres. Rejected: interleaved one at a time, showing them apart but nothing
   under contention; two api instances, which production doesn't run.
7. **One pin per chapter**, each shown red by breaking the code it covers, then restoring it; the test's
   infrastructure first, as preparations. A chapter failing for real is a bug, put back to the owner and taken
   through a use case spec first. Rejected: one pin per scenario, most assertions never seen red; no red at all.

8. **The payment webhook retries a concurrency conflict** before answering 409, found by the market day's chapter 2:
   two payments completing at once at one stall both append to the day's book, and the second waited on Stripe's
   retry, an hour or more in live mode. It recognises `ConcurrencyError` by its class, a second named exception to
   the polymorphism rule beside `Subscriptions`' checkpoint conflict. Rejected: `FakeStripe` retrying as Stripe does,
   keeping the hour; every command retrying in the command gateway, some calling Stripe before they append; the book
   locked on load, a transaction and a lock per command across the event store; comparing the error's name, the same
   check by another name. Spec, before the chapter goes green: two orders whose checkouts complete at once at the
   same stall are both placed (`order-placement.spec.ts`), the payments' fake answering both checkouts together.

The scenarios run on a testcontainers Postgres, or the database `TEST_POSTGRES_URL` names, one file at a time, by hand
and nightly, never in CI.

## Preparations

1. `bootProductionApp` boots on a `FakeClock` each scenario gives; the vendor's life gets one at a fixed instant
2. `bootProductionApp` replaces the four sweeps' ticks by `Subject`s, answered by name
3. `StripeDelivery` signs and dates its notices on the scenario's clock
4. `FakeStripe` sends the payment succeeding on capture, the hold canceled on a cancel and on `expireHold`,
   `refund.created` on a refund and `refund.updated` on `moveRefundTo`
5. `VendorTakingOrders.onboard(…)`

## Chapters

A market day (`market-day.scenario.ts`), three vendors at Sceaux on a Tuesday

1. three vendors taking orders plan the same Tuesday, each their own menu; the storefronts show the day in progress
2. customers check out at the three stalls in parallel and pay at Stripe; each vendor's list shows only their own
   orders, numbered from 1
3. the vendors answer in parallel: accepted orders captured and paid, each given a code; a refused order's hold
   released
4. an order nobody answers expires on the expiries' sweep 10 minutes later, its hold released
5. a vendor marks a dish sold out as its last portion goes; the next customer's checkout for it is refused
6. codes typed at the three stalls in parallel each collect their own stall's order; a code from another stall
   matches nothing
7. an order handed over without its code
8. after the day's end, the day's-end sweep records the paid order nobody collected as not collected
9. after midnight, the customer details' sweep erases the day's details
10. next Tuesday, the lists empty, a new order is number 1 again

A day closed by hand (`day-closed-by-hand.scenario.ts`), one vendor

1. an order paid, another awaiting an answer
2. the vendor closes the day: the order awaiting an answer refused by the closing, its hold released; checkout
   refuses the day as closed
3. at the day's end the paid order is forfeited and refunded
4. its code typed at the stall answers forfeited

A registration's troubles (`registration-troubles.scenario.ts`)

1. Stripe refuses the account, the registration failed; *Réessayer*, with a new token, connects it
2. Stripe asks for information by a date; the vendor's payment account shows it due
3. a registration caught in flight: Stripe unreachable as the vendor is erased; her registration failed, another
   vendor's behind it still connected

Then a wide refactor sweep.
