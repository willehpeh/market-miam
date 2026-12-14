# Pausing online orders: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 1 points here until it lands, then the ADR and the plan hold what stays.

## Decisions (2026-12-14)

- **The pause lives in Market Days**, on the vendor's market day beside the close by hand. Checkout and the storefront
  read it from the live day, as they read a closed day; Ordering records nothing, since nothing after the hold asks it.
  Rejected: Ordering's order book, which would make Checkout and the storefront read two sources and gains nothing from
  the book's one stream; a view of its own in Ordering.
- **Checkout refuses with a reason of its own, `paused`**, and the live day answers when the pause ends. Rejected:
  `not-taking-orders`, which means a vendor not set up for orders and has no end.
- **Which days**: refused on a day not today (`MarketDayNotTodayError`), ended (`MarketDayEndedError`) or closed by
  hand (`MarketDayClosedError`); allowed before opening; a second pause replaces the first. Resuming a day not paused,
  or a timed pause already run out, records nothing; only a day not today refuses it.
- **A duration in minutes, the end recorded**: the server adds the duration to its clock (decision 35) and the event
  records `until`; no duration is an open-ended pause. A pause past the day's closing is accepted. Nothing fires when a
  pause runs out: reads compare `until` with the clock. Rejected: an end time worked out on the phone's clock.
- **Names**: `OnlineOrdersPaused { marketId, date, time, until? }` and `OnlineOrdersResumed { marketId, date, time }`,
  the stand still selling over the counter; commands `PauseOnlineOrders(vendorId, marketId, date, minutes?)` and
  `ResumeOnlineOrders(vendorId, marketId, date)`; the duration `PauseDuration`. Rejected: `TradingPaused`,
  `OrderingPaused`, `MarketDayPaused`; `PauseLength`, `Minutes`.
- **Order of reasons**: closed, not yet open, ended, not taking orders, paused, sold out.
- **The vendor's view carries the pause** in this item, its query deciding by the server's clock.
- **Elsewhere**: the screen's default duration, with the vendor app (item 9); the api's routes (item 8); the
  storefront showing the end time.

## Specs

`PauseOnlineOrders` (`test/src/market-days/pause-online-orders`)

1. a pause of 20 minutes records `OnlineOrdersPaused` with `time` and `until` 20 minutes later
2. a pause without a duration records `OnlineOrdersPaused` without `until`
3. `PauseDuration` refuses zero
4. `PauseDuration` refuses a negative number
5. `PauseDuration` refuses a fraction
6. refused on a day not today, `MarketDayNotTodayError`
7. refused on an ended day, `MarketDayEndedError`
8. refused on a day closed by hand, `MarketDayClosedError`
9. a day not yet open is paused
10. a day already paused records a new `OnlineOrdersPaused` with the new `until`

`ResumeOnlineOrders` (`test/src/market-days/resume-online-orders`)

11. a paused day records `OnlineOrdersResumed`
12. a day not paused records nothing
13. a timed pause already run out records nothing
14. refused on a day not today, `MarketDayNotTodayError`

`FindLiveMarketDay`

15. a paused day answers `pause: { until }`
16. an open-ended pause answers `pause: {}`
17. a pause past its `until`, by the clock, answers no pause
18. a resumed day answers no pause

`MarketDayView`

19. the store keeps the pause and its `until`, cleared on resume: a contract row run in memory and on Postgres, with
    a migration
20. the query answers no pause once `until` has passed

`StartCheckout` (Ordering)

21. a paused day is refused with `BasketRefusedError('paused')`
22. a paused day with a dish sold out is refused as `paused`; one not taking orders as `not-taking-orders`

api

23. `MarketDaysTradingDays` passes the live day's pause to the stand

## When it lands

ADR 0067's 2026-12-05 amendment lists the pause among the rules over the book: amend it. The plan's *2, rush* row
and step 2's flow cell name the events and say the pause lives in Market Days.
