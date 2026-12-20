# Ordering's events carry the vendor in metadata only: specs

Temporary: `NEXT_BEHAVIOURS.md`, *Ordering*, item 1, points here; deleted when the item lands. ADR 0014 puts the vendor
in an event's metadata, stamped by `VendorScopedEvents.save` and read by `vendorIdFrom(event)`. Ordering's 27 order
events and 9 merchant events also carry `vendorId` in their payload. Production holds no Ordering event (the owner,
2026-12-19), so the payload's copy goes with no upcaster, before live keys.

## Decisions (2026-12-20)

- One event type per red: its shared builder drops `vendorId`, and every spec asserting that event fails for that one
  reason. Rejected: a new test per reader with the builders changed under green, not driven by a failing test; one red
  for all, the hardest failure to read.
- A reader builds the day through one function at the events' edge, `marketDayFrom(payload, vendorId)` in
  `order/events/`, the payload's `marketId` and `date` typed inline; readers pass `vendorIdFrom(event)`, and
  `MarketDayKeys.toEncrypt` the vendor from the metadata it is handed. `VendorMarketDay` knows nothing of events.
  Rejected: a factory on the day taking a stored event, a value object parsing an envelope and needing a second
  factory for the write path; a value for a day without its vendor, which nothing in the domain says; `marketDayFor`,
  `for…` meaning a lookup here; `marketDayOf`, with no precedent.
- The readers move first, as a refactor under a green bar with no new tests: every spec seeds the same vendor in the
  payload and the metadata, and a reader still reading the payload cannot pass once its event has lost it. Rejected: a
  red per reader seeding two vendors, tests written to be deleted.
- Shown in full: the first merchant red and the first order red. The rest run straight through, stopping where a red
  fails for a second reason or a reader was missed.
- Not in the item: Stripe's own order metadata; Market Days' events.

## Where building stands

The readers, the nine merchant events and the 27 order events are built: no Ordering event's payload carries the
vendor. The book writes each payload's market and date from `VendorMarketDay.marketId()` and `date()`. The sweep is
left.

## Specs

Preparation, under a green bar, a commit per reader: the order list's projection, with `marketDayFrom`; the unanswered
and uncollected orders' projections; `EmailsCustomers`; `MarketDayKeys`, encrypting and decrypting;
`WithdrawsHeldOrders`; `CreatesPaymentAccounts`, handing the vendor on to the api's request.

Then one red per event type:

1. Merchant events, `merchant-events.ts`: registration started, failed, confirmed; enabled, disabled; issue detected,
   resolved; details awaited, provided.
2. Order events, `order-events.ts`: placed, not placed; accepted, refused, refused by closing, expired, cancelled,
   withdrawn; payment taken, captured by hand, order captured by hand; collected, collected without code, not
   collected, forfeited by vendor; hold released, order released; payment refunded, refunded in full, refund failed;
   payment disputed, order disputed, dispute won, lost; day closed by hand, reopened; unmatched code entered.

Then the sweep: `VendorMarketDaySnapshot` and the emails' `OrderOfTheDay` where they still imply a payload with a
vendor; the api's specs and scenarios in full.
