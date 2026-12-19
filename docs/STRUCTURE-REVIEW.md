# Structure review, 2026-12-19

A review of the commands, queries and events of both contexts, asked as: what would a wiped production database
allow? Decided parts are in `NEXT_BEHAVIOURS.md`, *Ordering*, items 1 and 2; the rest is recommended, not decided.

## What production holds (the owner, 2026-12-19)

- No Ordering event, and no `OnlineOrdersPaused` or `OnlineOrdersResumed`. Not checked by a query from a session.
- So every Ordering event type, payload and stream name can change with no upcaster, until live keys (item 3).
- A wipe would also need Auth0's users, Stripe's sandbox accounts, Cloudinary's folders and the live client's
  `vendorId` handled by hand: the client re-invited, or its ID re-seeded.

## Decided

- The pause of online orders moves to Ordering (item 1, `docs/ORDERS-PAUSE-SPECS.md`).
- Ordering's events carry the vendor in metadata only, ADR 0014 (item 2). Its red is an edit to the shared builders
  in `test/src/ordering/order-events.ts` and `merchant-events.ts`, which fails every spec asserting that event at
  once. Open: the rule for those reds; proposed, one event type per red, many tests failing for one reason. Only the
  five readers of a payload's `vendorId` (`VendorMarketDay.from(payload)`) get new tests.
- `takesOrders` moves to Ordering when the legal identity has a context of its own (*Held for a trigger*).

## Recommended, not decided

1. **A payment stream, split out of `OrderBook`.** Four commands raise an event pair, one in each language, against
   ADR 0009: `PaymentRefunded` + `OrderRefundedInFull`, `HoldReleased` + `OrderReleased`, `PaymentCapturedByHand` +
   `OrderCapturedByHand`, `PaymentDisputed` + `OrderDisputed`. A stream keyed by `paymentId` would record what Stripe
   said and a processor tell the order; its first event would carry the order and day, so webhook handlers stop asking
   Stripe `orderOf`, and a late dispute no longer rehydrates a day's book. `Merchant` and the account notices belong
   beside it, the notices as a queue table (ADR 0067 calls them transport). Inside `ordering` first; a package of its
   own only if the language diverges (ADR 0048). Free only before live keys.
   - Since the refunds slice (2026-12-19): `PlacedOrder.refund` takes a `CapturedPayment` and remembers which refunds
     ended the order, `OrderBook.isEndingRefund` answers `EmailsCustomers`, and a refund is recorded on a payment
     captured by hand for an order never placed. The split is harder, and a payment with no order behind it is its
     clearest case.
   - Its reds rewrite existing order book specs: the payment events' stream, and the pairs.
2. **A Vendors context.** Invitation, registration, the Auth0 account, erasure, the subdomain and the legal identity
   have the operator as actor and a lifecycle of their own, and both contexts need them (`FindSubdomainOf`). A package
   move: event types and `vendor-{id}` streams keep their names, imports change, no red.
3. **The close by hand** stays Market Days' fact, forwarded by the bridge; an integration event published by Market
   Days once a second consumer appears (ADR 0066, amended 2026-12-14).

## Needing a wipe, or an upcaster

- `vendorId` in the payload of `Vendor`'s events and `StorefrontOpened`, against ADR 0014.
- Market Days' local `date` and `time` strings, where Ordering records instants (ADR 0072).
- Stream names: `vendor-{id}` beside `market-day/{vendor}/{market}/{date}`, Market Days' unprefixed.
- Legacy optionals: `allergens?`, a variant's `id?`, `price?` beside `variants?`; `MarketPricesSet`'s
  `number | Record` (code quality, item 6).
- `MarketScheduleRegistered` and `MarketScheduleAmended` each carrying the whole market.
- The `enc:v1` reader, and the migrations as one baseline.

Not verified: ADR 0066 says `VendorErased` crosses to Ordering; no Ordering code reads it yet.
