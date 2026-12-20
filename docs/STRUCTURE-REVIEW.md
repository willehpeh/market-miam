# Structure review, 2026-12-19

A review of the commands, queries and events of both contexts, asked as: what would a wiped production database
allow? Apart from *Decided*, it is recommended, not decided.

## What production holds (the owner, 2026-12-19)

- No Ordering event, and no `OnlineOrdersPaused` or `OnlineOrdersResumed`. Not checked by a query from a session.
- So every Ordering event type, payload and stream name can change with no upcaster, until live keys (`NEXT_BEHAVIOURS.md`, *Ordering*, item 1).
- A wipe would also need Auth0's users, Stripe's sandbox accounts, Cloudinary's folders and the live client's
  `vendorId` handled by hand: the client re-invited, or its ID re-seeded.

## Decided

- `takesOrders` moves to Ordering when the legal identity has a context of its own (*Held for a trigger*).

## Recommended, not decided

1. **A Vendors context.** Invitation, registration, the Auth0 account, erasure, the subdomain and the legal identity
   have the operator as actor and a lifecycle of their own, and both contexts need them (`FindSubdomainOf`). A package
   move: event types and `vendor-{id}` streams keep their names, imports change, no red.
2. **The close by hand** stays Market Days' fact, forwarded by the bridge; an integration event published by Market
   Days once a second consumer appears (ADR 0066, amended 2026-12-14).
3. **A live day context, noted and not recommended now** (2026-12-20). Market Days holds two things: planning
   (the schedule, the menu, the bilan) and running the day (`MarketDayClosed`, `MarketDayReopened`, the four sold-out
   marks, the phase). The question "is this stand taking online orders now, and what is in hand" is answered from
   both contexts in four places: Ordering's `MarketDaysTradingDays`, the api's `public-storefront/`, the customer
   app's view model, and the vendor app's `live-stand/`, its poll of markets open for orders included. A context
   owning the running part with Ordering's pause would answer it from one side.
   - Against: the live events share `market-day/{vendor}/{market}/{date}` with `MarketDayMenuSet` and
     `MarketDayBilanRecorded`, and production is taken to hold them (not checked), so the split needs a second stream and an upcaster or a
     copy; the sold-out marks are checked against the menu, which is planning; `takesOrders` would still come from
     the legal identity.
   - The other reading, kept for now: the contexts are right and each app has a named place that combines them,
     owning no facts, which `public-storefront/` and `live-stand/` now are.
   - A trigger to look again: a third rule over the running day that both contexts must read, or the close by hand
     gaining a second consumer (item 2).

## Needing a wipe, or an upcaster

- `vendorId` in the payload of `Vendor`'s events and `StorefrontOpened`, against ADR 0014.
- Market Days' local `date` and `time` strings, where Ordering records instants (ADR 0072).
- Stream names: `vendor-{id}` beside `market-day/{vendor}/{market}/{date}`, Market Days' unprefixed.
- Legacy optionals: `allergens?`, a variant's `id?`, `price?` beside `variants?`; `MarketPricesSet`'s
  `number | Record` (code quality, item 6).
- `MarketScheduleRegistered` and `MarketScheduleAmended` each carrying the whole market.
- The `enc:v1` reader, and the migrations as one baseline.

Not verified: ADR 0066 says `VendorErased` crosses to Ordering; no Ordering code reads it yet.
