# 0067. Stripe's notices: accounts through one processor, payments direct, the first event the gate

Date: 2026-11-15 · Status: Accepted

Amends ADR 0009 (streams named after the vendor): a notice's stream is named after Stripe's event.
Closes `docs/archive/DEFERRED.md`'s *Client-supplied idempotency*. Builds on ADRs 0005, 0015, 0036
and 0066.

## Context

Stripe's outcomes enter Ordering's log only through webhooks (`docs/ORDERING-PLAN.md`, R2), and
Stripe delivers them at least once and in no set order. Accounts v2 sends thin events: Stripe's
event ID and the account's ID, no state. Stripe recommends thin events for new integrations, says
to fetch the latest state before acting even on a snapshot, and has a thin form of every payment
event the order's flow needs.

**Fetching races.** Two notices for one account, at two instances, each fetch, and the staler
write can land last. Optimistic concurrency on the vendor's stream nearly fences it, since a stale
writer that loses the append reloads and fetches again. It fails when a check finds nothing to
record:

1. The record says card payments are active.
2. Instance A loads it, fetches while card payments are briefly off, and stalls.
3. Stripe turns them back on. Instance B loads, fetches, finds nothing changed, records nothing.
4. A wakes and records them off, without conflict, since nobody wrote after it loaded.

**Accounts and payments differ.** An account's state goes both ways: card payments stop and start,
issues open, close and reopen. An order's only moves forward: held, then taken or released;
refunds add up; a dispute opens, then closes.

## Decision

**Account notices are recorded first, then read in order by one processor.** The webhook checks
Stripe's signature and records the notice, calling nothing and looking up no vendor. One processor
reads notices in log order, and ADR 0036 lets one instance commit each, so fetch-then-write runs
one at a time and a later fetch is the fresher. It fetches the account and records what changed.
It uses nothing from a notice but the account's ID: whatever order notices arrive in, the notice
for Stripe's last change is fetched after that change, and the record ends at Stripe's state.

**Payment events go direct, once orders exist.** An order only moves forward, so it absorbs late
and repeated events by recording nothing, and refuses early ones, which Stripe delivers again. No
notice, and no single processor, in the busiest path.

**A stream keyed on the identity the outside world sends back, its first event the gate.** A
notice's stream is named after Stripe's event: a replay finds its first position taken (ADR 0005)
and records nothing. This closes `DEFERRED.md`'s *Client-supplied idempotency*; its general front
gate waits for a key supplied by a browser with no stream to name.

**Notices are transport, not facts.** No projection reads them. They are recorded so the processor
can read them in order, and could move to a work queue if the api ever has one (ADR 0066).

**Events record what we saw, not Stripe's history.** A change undone between two fetches goes
unrecorded, and a recorded change is timed by our clock. Stripe keeps its own history.

**One processor, for now.** Account notices come a dozen or two per onboarding. If its lag shows in
Honeycomb, split it by account.

## Consequences

- A replayed notice costs a 200. A repeat that got past the gate would cost one fetch that records
  nothing.
- Each account change costs two appends, the notice and the outcome: negligible.
- Payments never queue behind one processor.
- A fetch made just after a thin event shows the object's latest state, never one older than the
  event's change: Stripe support's automated reply, 2026-12-28, quoting Stripe's docs on thin events.
  So no re-check of accounts not yet able to take payments is needed.
- An early payment event waits on Stripe's backoff, an hour or more in live mode. A sandbox retries
  three times over a few hours, so a test that provokes one can lose it.

## Rejected

| Option | Why not |
|---|---|
| Account snapshots applied directly | A late snapshot overwrites a fresher one, with nothing to order them by |
| The webhook fetches the account and writes to the vendor's stream | The race above: optimistic concurrency fails when a check records nothing |
| Every Stripe event through notices and one processor | At a Saturday noon rush, payments would queue behind it, each waiting on a fetch |
| A table of received Stripe event IDs | A table and a migration for what a stream's first position already does |
| Notices in an inbox table outside the log | The better model, since notices aren't facts, but a second way of reading and per-account order to re-solve, for a dozen notices per onboarding |
| A message broker | ADR 0066 |

## Amendment (2026-12-05): a day's orders share one book

- **Payment events go to the vendor's order book for the market day**, one stream per vendor,
  market and date (`ordering-order-book/<vendor>/<market>/<date>`), named from the held order Stripe
  sends back, not one stream per order. The book records each order's hold once, by its order ID:
  a replay records nothing, as the stream's first position did before.
- **Why:** the vendor reads an order by its number in the day (*n° 14*), quoted later to the
  customer, so it is recorded on `OrderPlaced`, counting the day's placed orders; a refused order
  takes none. Counting needs one stream that sees the day, whose concurrency check stops two
  orders taking one number. Step 4's code unique across the day's book (2026-12-13), closing by hand,
  the day's end, the pause and the day's key are rules over the same day.
- **Cost:** every order event of the day, the vendor's taps and Stripe's webhooks alike, appends
  to one stream; a conflict is retried, by Stripe for a webhook. The book is folded whole for each
  command, a few hundred events at most.
- **Rejected:** the number counted by a projection, which a change to the rule would renumber on
  rebuild, after customers were told it, and which a processor sending it could read before it was
  counted; a numbering stream beside one stream per order, two appends per order for the count
  alone.

## Amendment (2026-12-13): the vendor's answer, the capture and the code, on the book

- **The book holds the order's lifecycle.** `OrderPlaced` records `answerBy`: 15 minutes after the hold (10 until 2026-12-24), or the
  market's end time when sooner, which the trading day answers from the end Market Days' live day gives as an
  instant. The book enforces it: any answer after it, the vendor's or the customer's, is refused as an expired
  order (`OrderClosedError`, reason `expired`), even before `OrderExpired` is recorded; an order it never placed is
  refused (`UnknownOrderError`); a second acceptance records nothing.
- **The whole hold is captured.** `OrderAccepted` names the order's payment and account, so `CapturesPayments`
  captures from the event alone; the vendor accepts the whole order or refuses it.
- **Payment taken, with the code.** `PaymentTaken` is recorded from Stripe's `v1.payment_intent.succeeded`, the
  order found from the PaymentIntent's metadata. The book draws the customer's code from `CollectionCodes` until it
  holds one it hasn't given that day, paid or collected; the code is encrypted under the day's key. A payment for
  an order the book has never heard of is refused, so Stripe retries it until the order is placed. A receipt is
  answered only once the payment is taken (`OrderNotPaidError`).
- **Payment captured by hand.** A vendor can capture a hold from the Express Dashboard, which sends the same events
  as our capture. On an order not accepted, awaiting an answer, ended or not placed, the book records
  `PaymentCapturedByHand` (the order, its payment and account, when), never `PaymentTaken`, so a payment taken
  always carries its code; it ends an order still open (`OrderClosedError`, reason `captured-by-hand`), and
  `RefundsPaymentsCapturedByHand` refunds it in full, trying again while Stripe gives no answer. No receipt: no sale
  took place (the accountant's K9). Rejected: a capture by hand taken as the vendor's acceptance, a second way to
  accept that skips the undo and races the customer's cancel; `PaymentTaken` without a code, a rule hidden in an
  optional field.
- **How an order ends unanswered.** The vendor refuses it (`OrderRefused`), the customer cancels it before the
  acceptance reaches us (`OrderCancelled`), or `ExpireUnansweredOrders` expires it past its `answerBy`
  (`OrderExpired`), finding it in a view of orders awaiting an answer, the book judging the deadline against its own
  `answerBy` whatever the view says. Each names the payment and account, so `ReleasesHolds` releases the hold from
  the event alone, as it does an order not placed (`OrderNotPlaced`), trying again while Stripe gives no answer. An order already accepted refuses a refusal or cancellation (`OrderAlreadyAcceptedError`); one
  refused, cancelled or expired refuses any answer (`OrderClosedError`, its reason the way it ended); a repeated
  answer records nothing.
- **Hold released.** `HoldReleased`, recorded from Stripe's `v1.payment_intent.canceled` (`RecordHoldReleased`),
  names the order, its payment and when, never Stripe's reason. It confirms the release of an order already ended
  or never placed; on an order still open, Stripe's 7-day expiry or a release we didn't ask for, it ends the order
  (`OrderClosedError`, reason `released`), and the view of orders awaiting an answer drops it. A hold released on
  an order the book never placed, as a page abandoned after a declined card is, records nothing and refuses
  nothing; a repeated release records nothing.
- **An account disabled.** On `PaymentAccountDisabled`, `WithdrawsHeldOrders` finds the vendor's orders awaiting an
  answer in their view and withdraws each (`OrderWithdrawn`, at the event's `disabledAt`; `OrderClosedError`, reason
  `withdrawn`), the book recording nothing for one answered since; `ReleasesHolds` releases the hold. An order an
  acceptance already reached is left to its capture. A Checkout completing once the account takes no card payments
  is not placed (`OrderNotPlaced`, reason `not-taking-orders`): the merchant's account names the trading day an order
  meets. Rejected: letting the orders expire, which keeps a customer waiting up to 15 minutes; reading the vendor's
  books for the day, which needs Market Days to name the vendor's markets, for a view behind by seconds at most.
- **Collected, with the code or without it.** `EnterCode` matches a code against the book's paid orders and answers
  its outcome rather than throwing, since a mismatch is recorded: `OrderCollected`, answered `collected` with the
  order; `UnmatchedCodeEntered`, the day and when but never the digits, answered `unmatched`, never capped, the api
  limiting attempts; a code whose order was already collected, either way, answered `already-collected` with the
  order, recording nothing, so a retried request or a returning customer isn't taken for a typo. A code not six
  digits is refused (`MalformedCollectionCodeError`). `HandOverWithoutCode` records `OrderCollectedWithoutCode`, its
  own event so the customer is emailed at once; an order already collected records nothing, any other not paid is
  refused (`OrderNotPaidError`), closed or not, and one never placed is unknown. Rejected: a mismatch thrown after its
  record, which reads as a failed request; a projection read back in the same transaction, which answers what the
  book already knows; the typed digits recorded, which serve no decision.
- **In the api (2026-12-15).** The vendor answers through a route per answer under today's orders at a market,
  naming the order by its ID, the vendor from the login and the date today in Paris by the server's clock, as the list reads today's
  orders; the market stays, a vendor trading at two markets on one date. A success answers 204, a repeat included;
  `UnknownOrderError` 404, another vendor's order included; `OrderAlreadyAcceptedError` 409
  `{ refused: 'already-accepted' }`; `OrderClosedError` 409 `{ refused: <its reason> }`. One filter per refusal, on
  that controller only, so a payment webhook's unknown order still fails for Stripe to retry: one filter for all
  three would choose the status by the error's class, and an error answering its own status puts HTTP in Ordering.
  `UnansweredOrdersSweep` dispatches `ExpireUnansweredOrders` each minute and a run stops at its first failure, an
  error span, the next minute starting again. The four processors replayed production's log from position 0, which
  held no `OrderAccepted` and no order awaiting an answer. Rejected: the market and date in full in the path; finding
  the book from the order's ID through a view; 410 for an order closed; each order expired on its own with a
  catch-all; a dead-letter queue; seeding a new processor's checkpoint at the head of the log. (Since ADR 0083 a
  run no longer stops at its first failure: each order is tried on its own, the rejection above reversed once a
  failing order could be counted and paged on.)
- **Rejected:** capturing part of the hold, which needs an order edited on the vendor's screen and the receipt
  recomputed; finding a payment's order by looking up its Checkout Session, or from a view of our own; a code unique
  only among orders not yet collected, a rule to revisit once collection exists.

## Amendment (2026-12-14): the day closed by hand, and its end

- **Closing by hand.** `RecordDayClosedByHand` records `DayClosedByHand`, then `OrderRefusedByClosing` for each
  order awaiting an answer, with its payment and account, in the book's one append: one decision on one aggregate,
  one event per ending. An order past its `answerBy` is left to expire. `ReleasesHolds` releases the hold, the view
  of orders awaiting an answer drops it, and any later answer is refused (`OrderClosedError`, reason
  `refused-by-closing`). A book holding no placed order records nothing, so a vendor not taking orders gets no
  stream; a book already closed records nothing. Known race, accepted: an order placed in the instant of a close on
  an empty book, appended after the close, awaits an answer on a closed day. `RecordDayReopened` records
  `DayReopened` only on a book closed by hand; orders refused by closing don't come back, and a second close refuses
  the orders then awaiting an answer. Rejected: `OrderRefused`, which says the vendor looked at the order; one day
  event carrying the orders' IDs, which widens every processor's retry.
- **The end.** `EndUncollectedOrders`, a sweep each minute, reads the days holding paid orders not collected from
  `UncollectedOrders` and asks each day whether it has ended. Each paid order not collected becomes
  `OrderNotCollected`, a no-show, the vendor keeping the money; or `OrderForfeitedByVendor`, with its payment and
  account, when the book stands closed by hand or the vendor is no longer scheduled on the day, refunded by
  `RefundsForfeitedOrders`. No `DayEnded` until something reads it. Rejected: `endsAt` recorded on `OrderPlaced`,
  which an end time amended during the day would make wrong; ending at midnight.
- **After the end.** A no-show can still be collected, with its code or without. A forfeited order can't: its code
  answers `forfeited` with the order, recording nothing, and `HandOverWithoutCode` refuses it (`OrderClosedError`,
  reason `forfeited`).

## Amendment (2026-12-14): refunds and disputes recorded

- **The amount captured.** `PaymentTaken` and `PaymentCapturedByHand` record `amount`, in cents, from Stripe, so the
  book's money comes from Stripe at both ends. Every command taking an amount refuses one that isn't a whole number
  of cents above zero (`Amount`, `InvalidAmountError`). Rejected: the receipt's total, which holds only while Checkout
  charges exactly the lines.
- **Every refund Stripe reports**, the vendor's from the Express Dashboard and ours alike: `PaymentRefunded` (the
  order, payment, refund and amount) once succeeded, `RefundFailed` should it fail later, each keyed by Stripe's
  refund ID so a repeat records nothing. Where a refund came from is read from the book, never from a marker on it.
  The failure of a refund the book hasn't recorded is refused (`UnknownRefundError`), so Stripe retries.
- **A refund in full ends an order not yet collected**, a no-show included: `OrderRefundedInFull` beside the
  `PaymentRefunded` that completed it, in one append. In full means the refunds that haven't failed reach the amount
  captured. Its code then answers `refunded`, `HandOverWithoutCode` refuses it (`OrderClosedError`, reason
  `refunded`), the end skips it and `UncollectedOrders` drops it. A refund in part, or any refund after collection,
  changes only the money; a refund that later fails leaves the order ended. Rejected: refunds never touching the
  order's life, which leaves a refunded order collectable and forfeits it later; any refund ending it; a flag on
  `PaymentRefunded`, or the view summing refunds itself.
- **Disputes that move money**: `PaymentDisputed` when funds are withdrawn, with Stripe's dispute ID and the amount,
  then `DisputeWon` or `DisputeLost`; inquiries, early fraud warnings, Stripe's reason and the fee are not recorded.
  A dispute opened before collection ends the order as a refund in full does (`disputed`), and winning doesn't
  reopen it: a disputed charge can't be refunded. Closing a dispute the book hasn't recorded opened is refused
  (`UnknownDisputeError`); a repeated close records nothing.
- **Only on money captured.** A refund or dispute on an order whose payment isn't recorded is refused
  (`OrderNotPaidError`), and on one never placed (`UnknownOrderError`), so Stripe retries; one captured by hand or
  forfeited is recorded, as money only.
- **Recorded from Stripe's thin events** (2026-12-15). Each command carries what the event gives, the account, the
  refund's or dispute's ID and the event's time, and asks `Payments` for the rest: `issuedRefund` answers the
  refund's payment, amount and state (`pending`, `refunded`, `failed` or `cancelled`), `raisedDispute` the
  dispute's (`open`, `won`, `lost` or `inquiryClosed`); the order is found through `orderOf`. `v1.refund.created` and
  `.updated` record `PaymentRefunded` once Stripe shows the refund refunded, or failed, which went through first;
  `v1.refund.failed` records `RefundFailed` once Stripe shows it failed, a failure arriving first refused, so Stripe
  retries. `v1.charge.dispute.funds_withdrawn` records `PaymentDisputed`; `v1.charge.dispute.closed` sends both
  `RecordDisputeWon` and `RecordDisputeLost`, each recording only the state it names, so an inquiry closed records
  nothing. Rejected: the api reading the refund and sending the commands, behaviour outside a use case; one
  `RecordRefund` or `RecordDisputeClosed` matching Stripe's state; Stripe's undocumented `v1.charge.dispute.won` and
  `.lost`; `v1.charge.refunded` and `v1.charge.refund.updated`, not subscribed.
- **Every payment command is dated by the thin event's `created`** (2026-12-15), when Stripe sent it, from the signed
  body: `PlaceOrder`'s `placedAt`, `RecordPaymentTaken`'s `takenAt`, the hold's release, refunds and disputes alike,
  so a webhook delivered late doesn't lengthen the vendor's 15 minutes. Rejected: each object's own time, which
  Stripe gives under no common field and for some facts not at all; the time the webhook arrived.


## Amendment (2026-12-14): the pause lives in Market Days, not on the book

- **The pause is a fact of the vendor's market day**, beside the close by hand: `PauseOnlineOrders` records
  `OnlineOrdersPaused` with the server's time and, for a timed pause, `until` (the duration in minutes, `PauseDuration`,
  added to the clock); `ResumeOnlineOrders` records `OnlineOrdersResumed`. The 2026-12-05 amendment's *the pause* is
  no longer a rule over the book: nothing after the hold asks it, so the book's one stream gains nothing from it.
- **Read, never fired.** The live day and the vendor's `FindMarketDay` answer `pause: { until? }` only while it holds
  by the server's clock; a timed pause running out records nothing. Checkout refuses with `paused`, after `closed`,
  `not-yet-open`, `ended` and `not-taking-orders`, before `sold-out`.
- **Which days.** Refused on a day not today, ended or closed by hand; allowed before opening; a second pause replaces
  the first. Resuming a day not paused, or after a timed pause ran out, records nothing.
- **Rejected:** the pause on Ordering's book, which would make Checkout and the storefront read two sources; a view
  of its own in Ordering; `not-taking-orders` as the reason, which means a vendor not set up and has no end; an end
  worked out on the phone's clock; `TradingPaused`, the stand still selling over the counter.

## Amendment (2026-12-20): the pause lives in Ordering, on a stream of its own

Replaces the 2026-12-14 amendment's home for the pause; its rules of which days, and where `paused` falls among
Checkout's refusals, stand. Production held no pause event and no Ordering event (the owner, 2026-12-19), so nothing
recorded had to stay readable; migration 0039 drops `market_day_views`' two pause columns.

- **The pause is Ordering's fact**: its only meaning is whether an order may be placed. `OnlineOrdersPaused` and
  `OnlineOrdersResumed` are recorded by the `OnlineOrdersPause` aggregate on
  `ordering-online-orders-pause/{vendor}/{market}/{date}`, the vendor in metadata only (ADR 0014), the payload holding
  the market, the date, the instant and, when timed, the instant it ends. Market Days no longer knows it.
- **A stream of its own, not the book's.** A pause shares no invariant with orders: it touches none already placed.
  Start Checkout and Place Order read it beside the book, Place Order at the payment notice's own instant; a pause
  landing between that read and the append is missed and the order placed, as a dish sold out a moment before is
  (ADR 0066), the vendor answering every order.
- **The day pauses the orders.** The handler sends `pause(orders, pausedAt, length)` to the trading day, which refuses
  a day not today, closed by hand or ended, or tells the orders to pause; a day the calendar does not hold is not
  today. Resuming is refused on no day.
- **Read by folding the stream**, as `FindOrderForCustomer` reads the book: `{ kind: 'timed', until }`, an instant,
  `{ kind: 'until-resumed' }` or `{ kind: 'none' }`. Each frontend shows the instant in Paris time.
- **Combined outside both contexts.** In the api, `public-storefront/` asks Market Days for the storefront and
  Ordering for the pause of each market dated today; the lint keeping the two contexts' folders apart was not
  loosened. In the vendor app, `orders/` holds the pause and `live-stand/` holds the live screen, the read of the
  pause once today's day has loaded and the poll of markets open for orders, so `market-days/` and `orders/` do not
  import each other.
- **Rejected:** the pause on the order book's stream, ordering it strictly against placements at the cost of
  loading the book on every Checkout and the vendor's tap contending with customers and webhooks; a projection and a
  table for one stream read by its key; Market Days' `{ until? }` shape, where `{}` meant paused with no end; the
  frontend asking Ordering for the pause on every storefront refresh.

## Amendment (2026-12-16): the customer's order in the api

- **The link names the book**: the storefront's subdomain, the market, the date and the order, the vendor from the
  storefront's subdomain, the order by our `randomUUID`, never its number. `FindOrderForCustomer` answers
  `{ state, reason?, code? }` from the book: `awaiting-answer`, `accepted`, `paid`, `not-collected`, `collected`,
  `collected-without-code`, an ended order by the reason its 409 answers, and `not-placed` with its reason. An order
  past its `answerBy` is `expired` before the sweep records it, as the book refuses an answer then.
- **The code only while it can collect the order**: paid or a no-show, and never from midnight, Paris time, on the
  market's date, when the day's key is shredded, judged by the clock rather than by a shredded code.
- **The cancel mirrors the vendor's answer**: a route on the order, 204 a repeat included, 409
  `{ refused: 'already-accepted' }` or `{ refused: <its reason> }`, 404 for an unknown order or a storefront not
  published, through the same filters. `CancelOrder` takes the subdomain, its only caller the customer.
- **An order not yet placed answers 404**, as any unknown order; the storefront asks again for a while.
- **Their own rate limit**: 300 calls per visitor in 10 minutes, the status and the cancel together, apart from
  *Check out*'s 60.
- **Rejected:** a token of its own on `OrderPlaced`, which needs a view choosing the stream a command writes to; the
  receipt on the status page, which needs the seller's identity from Market Days' history for a copy the email
  carries; states grouped for the customer in Ordering, a second vocabulary; a 200 with a state the book doesn't have;
  one window shared with *Check out*; `DELETE` or `PUT …/cancelled` for the cancel; the code until the key's shredding
  whatever the order's state; the book recognising event-sourcing's shredded placeholder.

## Amendment (2026-12-16): the vendor's list, every ending its own event

- **Three endings of the book's own**, each in the same append as its payment fact, as `OrderRefundedInFull` beside
  `PaymentRefunded`: `OrderReleased` beside `HoldReleased` on an order still open, accepted included;
  `OrderCapturedByHand` beside `PaymentCapturedByHand` on one still open and not accepted; `OrderDisputed` beside
  `PaymentDisputed` before collection, a no-show included. The book reads those endings from the new events alone, the
  payment facts changing only the money; production's log held no order event. Processors keep following the payment
  facts; the views of unanswered and uncollected orders follow the endings.
- **The list follows every order event**: `OrderListProjection` keeps a row per placed order, by its `orderId`, its
  `state` in the customer's query's words (`awaiting-answer`, `accepted`, `paid`, `not-collected`, `collected`,
  `collected-without-code`, or an ending by its reason), one event mapped to one state. An order not placed is left
  off; one past its deadline stays `awaiting-answer` until the sweep expires it. Migration `0037` rebuilt the view,
  clearing it and rewinding its checkpoint.
- **Rejected:** `FindTodaysOrders` reading the day's book on each poll, a stream loaded and decrypted every 5 seconds
  per vendor; the projection copying the book's rules to tell an ending from a payment fact; `OrderEndedBy…`, a second
  naming family; `OrderLapsed`, wrong for a release the vendor made; keeping `status` beside the customer's `state`.

## Amendment (2026-12-16): at the stall, in the api

- **The routes**: entering a code under today's orders at a market, the code in the body, never in a URL that access
  logs keep, and handing an order over without its code on the order, each named for its act, the vendor from the
  login and the date today in Paris, as the vendor's answer does.
- **Typing the code collects the order in one step**, answered 200 `{ outcome, order: { number, lines } }`, the lines
  worded as the list's and never the code, so the screen draws from the answer whatever the polled list holds:
  `collected`, `already-collected`, `forfeited`, `refunded` or `disputed`, or `{ outcome: 'unmatched' }`, the mismatch
  recorded. A code not six digits answers 400 through `DomainErrorFilter`.
- **At most 20 entries a minute per vendor**, every code entered counted before the command, matched, unmatched
  or malformed; the 21st answers 429 with `Retry-After`. The codeless hand-over, which names an order and can't guess
  a code, is not counted.
- **The eighth unmatched code of a market day trips an alarm** (2026-12-24): the order book records
  `WrongCodeAlarmTripped` with its eighth `UnmatchedCodeEntered`, in one write, once a day. `EmailsOperator` emails the
  operator of it and of each `PaymentCapturedByHand`, at `OPERATOR_ALARMS_EMAIL`, through Brevo, once per alarm and
  never once the market day is over; `GET /api/ops/alarms` lists both, newest first, with the stall's subdomain and
  the names, or the IDs of a stall no longer found. Rejected: a window of minutes; every wrong code; the list's
  projection counting; a todo list closed by an event of its own; the list alone, or the email alone.
- **The codeless hand-over** answers 204, a repeat included; 404 for an order never placed or another vendor's;
  409 `{ refused: 'not-paid' }` for one not paid, through a filter on the vendor's orders alone, so the refund and
  dispute webhooks' refusal stays unfiltered for Stripe to retry; 409 `{ refused: <its reason> }` for one ended.
- **Rejected:** a GET or QUERY for the code, safe methods for a write that records every entry; one route for both,
  the controller choosing by the field sent; a route named for a state rather than an act; finding the order, then
  *Remettre la commande* recording it, which adds a tap and leaves a code shown but not handed over unrecorded; the
  order's ID alone in the answer; 422 or 400 for an order not paid; counting only unmatched entries, after their
  record; a count per market, a stolen session switching markets.

## Amendment (2026-12-16): the day in the api

- **The close reaches Ordering at once**: the api registers `ForwardsMarketDayClosures`, so closing the day by hand
  refuses its orders awaiting an answer (`OrderRefusedByClosing`, the hold released by `ReleasesHolds`) and
  reopening records `DayReopened`. Its replay of production's log from 0 records nothing: past closes reach books
  holding no placed order. The day's end, refunding forfeited orders, comes on its own. Rejected: forwarding the close
  with the day's end, leaving orders awaiting an answer answerable on a closed day until they expire.
- **The pause's routes**: pausing, with optional minutes, and resuming, each an act on the vendor's market day,
  204, one command per route, the date in the path as the close's and a day not today refused; every refusal, an
  invalid duration included, a 400 through `DomainErrorFilter`. The vendor app reads the pause from the vendor's
  market day. Rejected: the pause as a resource put and deleted; one route setting a paused flag beside optional
  minutes, a field meaningless beside the other and the controller choosing by it; the routes under today's orders,
  a Market Days command in Ordering's controller.
- **Act routes are verbs**: accepting, refusing, cancelling, handing over without the code and entering a code,
  renamed from nouns before any frontend called them; a route creating a resource stays a noun. Rejected: nouns for
  acts, and the two side by side.

## Amendment (2026-12-16): the day's end in the api

- **Two sweeps, staggered**: `UncollectedOrdersSweep` dispatches `EndUncollectedOrders` each minute, 30 seconds
  after `UnansweredOrdersSweep`'s ticks, each a pass of its own (ADR 0077; since ADR 0083 a pass isolates each order or day), so a day's end
  failing never holds back the expiries, nor the reverse. Rejected: one sweep for the day's clock dispatching both,
  a failure of the first skipping the second, or a catch per command; the two ticking in the same instant.
- **Replayed from 0**: the uncollected orders' projection and `RefundsForfeitedOrders` read production's log from
  its start, which held no order, as the processors before them did. Rejected: seeding their checkpoints at the
  log's head.
- **No sampling and no deadlines view yet**: each run asks every day holding paid orders not collected. Rejected:
  head-sampling the runs now, which drops the runs that end orders or fail with the idle ones; one view of
  deadlines now, speculative at one vendor.

## Amendment (2026-12-16): the payment webhook retries a conflict

- **Retried in the request, before answering 409**: two payments completing at once at one stall both append to the
  day's book, and the second lost its append. Left to Stripe's retry, an order waited an hour or more in live mode,
  the card held and the vendor's list missing it; the market day's scenario, three stalls at once, showed it. The
  payment webhook now runs each command again on a `ConcurrencyError`, up to five times, each try folding the book
  afresh; each append is its own transaction, so a retry starts clean. `ConflictRetries` tells the conflict by its
  class, the polymorphism rule's second named exception beside `Subscriptions`' checkpoint conflict (ADR 0036): a
  conflict is the store's, not a refusal. Rejected: keeping Stripe's retry, the hour with it; every command retried in
  the command gateway, some calling Stripe before they append; the book locked on load, a transaction and a lock per command across the event
  store; telling the conflict by its name, the same check by another name.
- **The vendor's answers retry too** (2026-12-16): the accept and refuse routes run their command through
  `ConflictRetries`, one provider for both controllers; both commands only append, so a retry acts once, and the vendor
  app reads every 409 as a refusal. Rejected: the app retrying a 409 without `refused`, telling two 409s apart in every
  client; both, a retry inside a retry.
- **Only an account's events are account updates, and an ID Stripe refuses as no account's is observed as nothing**
  (2026-12-21). The accounts destination also delivered person and onboarding-link events, whose related object's ID
  was read as an account's; Stripe refused the read and the processor retried it for good, holding back every update
  after it. The webhook now records an update only when the related object's type is `v2.core.account`. A read that
  Stripe answers with 400 `invalid_fields` on `id` answers `NoSuchPaymentAccount`, which the processor moves past;
  every other refusal throws with Stripe's status and answer, a 403 above all, which a wrong key also gets. Checked
  on the sandbox: Stripe answers 400 to an ID that is no account's and 403 to an account it does not hold, never 404.
  Rejected: trimming the destination's event types alone, nothing in the code guarding the next sandbox; skipping
  any 4xx, a wrong key then skipping every update in silence; moving the checkpoint by hand.
