# The market day ends: specs agreed (temporary)

Grilled with the owner on 2026-12-13 for `NEXT_BEHAVIOURS.md`'s *Ordering* item 1. Delete this file when the item
lands, once its decisions are in the code, its specs and the ADR amendments listed below.

## Decisions

- **A close by hand reaches Ordering through a bridge.** ADR 0066 lets no Market Days event into Ordering but the
  erasure, and lint (ADR 0070) forbids Ordering to import `market-days`. A new package, `market-days-to-ordering`,
  may depend on both contexts; the api depends on it. Its processor, `ForwardsMarketDayClosures`, follows
  `MarketDayClosed` and `MarketDayReopened` on the log and sends Ordering `RecordDayClosedByHand` and
  `RecordDayReopened`, in Ordering's words: a `VendorMarketDay` (the vendor from the event's metadata) and an
  `Instant` (the payload's local `time` on its `date`, read in Paris, ADR 0072). It translates and never decides.
  Rejected: Ordering reading Market Days' events (their shapes a promise); the api's close also commanding Ordering
  (two writes, not atomic); polling the published query for the close; a broker or in-process bus (ADR 0066's
  triggers haven't fired, and an in-process bus loses events); a processor in the api (tested only through HTTP);
  Market Days publishing integration events (worth it once a second consumer appears or `MarketDayClosed` must
  change shape). `MarketDaysTradingDays` may move into the bridge later, as a refactor of its own.
- **Closing by hand.** `RecordDayClosedByHand` records `DayClosedByHand`, then one `OrderRefusedByClosing` per order
  awaiting an answer, with its `paymentId` and `accountId`, in the book's one append, from the same command: one
  decision on one aggregate, so no processor. Rejected: `OrderRefused`, which says the vendor looked at the order; one
  day event carrying the order IDs, which widens every processor's retry and breaks ADR 0067's one event per ending.
  The close is recorded only if the book holds a placed order, so a vendor not taking orders gets no stream. Known
  race, accepted: an order placed in the instant of a close on an empty book, appended after the forwarded close,
  awaits an answer on a closed day; the vendor must accept it knowingly for it to matter. A close on a book already
  closed records nothing. `RecordDayReopened` records `DayReopened` only on a book closed by hand; orders refused by
  closing don't come back. `ReleasesHolds` releases an order refused by closing. Its `OrderClosedError` reason:
  `refused-by-closing`.
- **The end time.** A sweep each minute, `EndUncollectedOrders`, reads the `UncollectedOrders` view (days holding paid
  orders not collected, from `PaymentTaken`, `OrderCollected`, `OrderCollectedWithoutCode`, `OrderNotCollected`,
  `OrderForfeitedByVendor`) and asks `TradingDays` whether each day has ended; Market Days' phase is clock-only, a
  close by hand doesn't move it. Rejected: `endsAt` recorded on `OrderPlaced` (an end time amended during the day
  would end the book early); ending at midnight. Plain for now: the smarter schedule, asking again at
  `min(endsAt, now + 15 minutes)`, waits for Honeycomb to show `FindLiveMarketDay` matters (it makes five reads).
- **What the end records**, per paid order not collected, in one append: `OrderNotCollected`, a no-show, the vendor
  keeping the money; or `OrderForfeitedByVendor`, with `paymentId` and `accountId`, when the book stands closed by
  hand (closed and not reopened), refunded by a processor, `RefundsForfeitedOrders`, as `RefundsPaymentsCapturedByHand`
  does. No day-level `DayEnded` until something reads it; a payment taken seconds after the end is picked up by the
  next sweep.
- **A day the vendor is no longer scheduled on** (`TradingDays` answering `NoTradingDay`) has its paid orders not
  collected forfeited at once: the vendor withdrew the day. Each kind of `TradingDay` answers whether it has ended
  and whether it forfeits; the sweep never asks which kind it holds.
- **After the end.** A no-show can still be collected, with its code or without (`OrderCollected` after
  `OrderNotCollected`). A forfeited order can't: its code answers `{ outcome: 'forfeited', orderId }`, recording
  nothing, and `HandOverWithoutCode` throws `OrderClosedError('forfeited')`.
- **The day's totals by VAT rate leave this item**, held for a trigger with the monthly and annual closings: the live
  client is under the *franchise en base*, exempt (Legal → Cash register, §25).

## Specs

In `test/src/ordering/` unless marked.

`record-day-closed-by-hand`
1. records the day closed by hand, then refuses each order awaiting an answer by closing
2. records only the day closed by hand when no order awaits an answer (accepted, paid, refused, cancelled, expired,
   withdrawn orders left as they are)
3. records nothing for a book holding no placed order (empty, or only orders not placed)
4. records nothing for a day already closed by hand
5. closes again after a reopen, refusing the orders then awaiting an answer

`record-day-reopened`

6. records the day reopened on a book closed by hand
7. records nothing on a book not closed by hand (never closed, or already reopened)

An order refused by closing, rows in existing specs

8. accepting, refusing or cancelling it throws `OrderClosedError('refused-by-closing')`
9. expiring or withdrawing it records nothing
10. `ReleasesHolds` releases its hold

`end-uncollected-orders`

11. records a paid order not collected as not collected once its day has ended
12. records it forfeited by the vendor when the day was closed by hand and not reopened
13. records it not collected when the day was closed by hand, then reopened
14. records nothing while the day hasn't ended
15. records nothing for orders collected, with their code or without
16. forfeits paid orders not collected on a day the vendor is no longer scheduled on
17. records nothing for an order already not collected or forfeited

`UncollectedOrders` contract, in memory and in Postgres (`postgres/`)

18. lists the days holding paid orders not collected, dropping an order once collected, not collected or forfeited

Collected after the end

19. `EnterCode` collects a no-show whose code the vendor enters late
20. `EnterCode` answers that a forfeited order's code is forfeited, recording nothing
21. `HandOverWithoutCode` records a no-show collected late without its code
22. `HandOverWithoutCode` refuses a forfeited order, `OrderClosedError('forfeited')`

`refunds-forfeited-orders`

23. refunds the payment of an order forfeited by the vendor

`market-days-to-ordering`, the new package, its spec in `test/src/market-days-to-ordering/`

24. a market day its vendor closes refuses that day's orders awaiting an answer, at the close's local time read in
    Paris
25. a market day its vendor reopens records the day reopened

## Found while grilling

- `MarketDayClosed` and `MarketDayReopened` carry `{ marketId, date, time }`, the vendor in the stream's metadata,
  one shape since written; there is no upcasting in the repo.
- `FindLiveMarketDay` answers `undefined` for a day no longer scheduled; `MarketDaysTradingDays` then gives
  `NoTradingDay`. Its phase comes from `standingOf`, the clock alone.
- `Payments.refund` exists on the port and throws in `StripePayments` until item 9.
- `EventStore.append` takes a list; `OrderBooks.save` appends all the book raised in one call.

## When the item lands

- ADR 0066 amended: translations between contexts live in a bridge package, which translates and never decides.
- ADR 0070 amended: the bridge's tag, say `type:bridge`, between `type:context` and `type:app`.
- ADR 0067 amended: the close, the reopen and the end's endings.
- `NEXT_BEHAVIOURS.md`: item 1 deleted and the rest renumbered; this file deleted.
