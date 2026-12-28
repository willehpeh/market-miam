# Structure review, 2026-12-19

A review of the commands, queries and events of both contexts, asked as: what would a wiped production database
allow? Apart from *Decided*, it is recommended, not decided.

## Decided: no wipe (the owner, 2026-12-28)

Production's log is not wiped before the first live order. The list under *Given up for a wipe* is tidiness, none a
wrong behaviour, each carried by a small tolerant read; a wipe would change event shapes and stream names in both
contexts just before live payments, and need Auth0, Stripe's sandbox, Cloudinary and the live client set up again by
hand. The one reason that would have counted, test orders in a real vendor's books, does not hold: the test orders
of 2026-12-28 ran on a demo vendor. Any item below that comes to matter gets an upcaster then.

## What production holds (the owner, 2026-12-19)

- On 2026-12-19, no Ordering event, and no `OnlineOrdersPaused` or `OnlineOrdersResumed`. Not checked by a query from a session.
- Since 2026-12-28 it holds Ordering events, from an order cycle on a demo vendor: an Ordering event type, payload or stream name now changes with an upcaster.
- A wipe would also need Auth0's users, Stripe's sandbox accounts, Cloudinary's folders and the live client's
  `vendorId` handled by hand: the client re-invited, or its ID re-seeded.

## Recommended, not decided

1. **A live day context, noted and not recommended now** (2026-12-20). Market Days holds two things: planning
   (the schedule, the menu, the bilan) and running the day (`MarketDayClosed`, `MarketDayReopened`, the four sold-out
   marks, the phase). The question "is this stand taking online orders now, and what is in hand" is answered from
   both contexts in four places: Ordering's `UpstreamTradingDays`, the api's `public-storefront/`, the customer
   app's view model, and the vendor app's `live-stand/`, its poll of markets open for orders included. A context
   owning the running part with Ordering's pause would answer it from one side.
   - Against: the live events share `market-day/{vendor}/{market}/{date}` with `MarketDayMenuSet` and
     `MarketDayBilanRecorded`, and production is taken to hold them (not checked), so the split needs a second stream and an upcaster or a
     copy; the sold-out marks are checked against the menu, which is planning; whether the vendor takes orders would still
     depend on Vendors' VAT regime.
   - The other reading, kept for now: the contexts are right and each app has a named place that combines them,
     owning no facts, which `public-storefront/` and `live-stand/` now are.
   - A trigger to look again: a third rule over the running day that both contexts must read, or the close by hand
     gaining a second consumer.

## Given up for a wipe; an upcaster if one comes to matter

- `vendorId` in the payload of `Vendor`'s events and `StorefrontOpened`, against ADR 0014.
- Market Days' local `date` and `time` strings, where Ordering records instants (ADR 0072).
- Stream names: `vendor-{id}` beside `market-day/{vendor}/{market}/{date}`, Market Days' unprefixed.
- Legacy optionals: `allergens?`, a variant's `id?`, `price?` beside `variants?`; `MarketPricesSet`'s
  `number | Record` (the backlog's `DishPrices.read`).
- `MarketScheduleRegistered` and `MarketScheduleAmended` each carrying the whole market.
- The `enc:v1` reader, and the migrations as one baseline.

Not verified: ADR 0066 says `VendorErased` crosses to Ordering; no Ordering code reads it yet.
