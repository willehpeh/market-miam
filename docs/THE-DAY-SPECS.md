# The day: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 2, slice a, points here until it lands, then the code and its specs
hold what stays.

Market Days already closes, reopens, pauses and resumes the day and marks a variant sold out or available, each use
case built and specced in `test/src/market-days`; the read side answers `closed`, `pause` and `soldOutVariantIds`
from `GET /market-days/:marketId/:date`, and Checkout refuses a closed or paused day. Closing and reopening are wired
in the api (`PUT …/closed`); pausing, resuming and the variant marks are not. `ForwardsMarketDayClosures` is built and
specced in `test/src/market-days-to-ordering`, but the api doesn't register it. The catalogue's commands take a
variant's `id`; the api's `VariantBody` drops it.

## Decisions

Decided 2026-12-16:

1. **The close reaches Ordering in this slice**: `ForwardsMarketDayClosures` registered, so closing refuses the orders
   awaiting an answer at once (`OrderRefusedByClosing`, the hold released by `ReleasesHolds`), as frame 11 says.
   Slice b keeps the day's end: `RefundsForfeitedOrders`, `PostgresUncollectedOrders` and the sweep. Replaying
   production's log from 0 is safe: past closes reach books holding no placed order, which record nothing. Rejected:
   forwarding with slice b, which leaves orders awaiting an answer answerable on a closed day until they expire.
2. **The pause and its end are acts**: `POST /market-days/:marketId/:date/pause` with `{ minutes?: number }`, and
   `POST …/resume`, one command per route, the date in the path as the close's, a day not today refused. Rejected:
   `PUT`/`DELETE …/pause`; `PUT …/paused` with `{ paused, minutes? }`, a field meaningless beside the other and the
   controller choosing by it; `…/resumption`; the routes under `/orders/today`, a Market Days command in Ordering's
   controller.
3. **Act routes are verbs**: Ordering's five renamed in this slice, in a refactor commit before the pause:
   `…/acceptance` → `…/accept`, `…/refusal` → `…/refuse`, the customer's `…/cancellation` → `…/cancel`,
   `…/codeless-hand-over` → `…/hand-over-without-code`, `…/today/:marketId/code` → `…/today/:marketId/enter-code`.
   No frontend calls them yet. Routes creating a resource (`registrations`, `onboarding-link`, `absences`) stay.
   Rejected: nouns throughout, and two styles side by side.
4. **A variant's mark mirrors the dish's**: `PUT /market-days/:marketId/:date/items/:itemId/variants/:variantId/availability`
   with `{ soldOut: boolean }`, a flag set both ways, a retry recording nothing; a variant recorded before IDs is
   named by its name, URL-encoded. Rejected: `POST …/mark-sold-out` and `…/mark-available`, two shapes for one act at
   dish and variant level; the dish's route taking an optional `variantId`, the controller choosing by a field.
5. **The api specs through `VendorApi`** (ADR 0064): `market-day-close.spec.ts` and `market-day-availability.spec.ts`
   moved onto it in a preparation commit, the new rows joining them; the close reaching Ordering in a spec of its own
   under `ordering/`; the variants' IDs in a file of their own, `catalogue.spec.ts` left in its style. Rejected: new
   files beside the old ones, two styles for the same routes; rows added in the old style; migrating
   `catalogue.spec.ts`'s 20 tests in this slice.

Defaults: the pause and its end answer 204, as Ordering's acts; every refusal, `InvalidPauseDurationError` included,
400 through `DomainErrorFilter`; `VariantBody` gains `id: z.string().optional()`; frame 11 counts from today's list and
says its end time from `GET /market-days/:marketId/:date`, nothing new read.

## Specs

Refactor, under a green bar: Ordering's five act routes renamed (decision 3), `VendorApi` and `Visitor` following.

Preparation, touching only test objects and spec setup: `market-day-close.spec.ts` and
`market-day-availability.spec.ts` onto `VendorApi` and `TuesdayAtBelleville`, `VendorApi` reopening a day and marking
a dish available.

The close reaching Ordering (`apps/api/src/app/ordering/closing-the-day.spec.ts`)

1. closing the day refuses each order awaiting an answer, `OrderRefusedByClosing` recorded, and accepting it then
   answers 409 `{ refused: 'refused-by-closing' }`
2. reopening a day closed by hand records `DayReopened` on the day's book; passes early, spec 1's green registering
   both handlers since the forwarder also sends `RecordDayReopened`, which the close spec's reopen reaches; shown red
   by skipping the book's reopen in `RecordDayReopenedHandler`

The pause (`apps/api/src/app/market-days/market-day-pause.spec.ts`)

3. pausing for the minutes given, or until resumed, answers 204, the day answering `pause: { until: '11:20' }` or
   `pause: {}`
4. resuming answers 204, the day answering no pause
5. a pause not a whole number of minutes above zero answers 400; passes early through `DomainErrorFilter`, shown red
   by breaking `PauseDuration`'s check, then restoring it

Checkout (`apps/api/src/app/ordering/checkout.spec.ts`, its refusal table)

7. a row `paused`, after the vendor pauses; passes early once 3 is green, shown red by breaking `Stand`'s
   `OnlineOrdersPaused`, then restoring it

The variant marks (`apps/api/src/app/market-days/market-day-availability.spec.ts`)

8. marking a variant sold out answers 200, the day answering it in `soldOutVariantIds`
9. marking it available again answers 200, the day answering none

The variants' IDs (`apps/api/src/app/market-days/variant-ids.spec.ts`)

11. a dish added with its variants' IDs, then revised renaming one, lists each variant under the ID sent

Not written: an api row for each domain refusal (not today, closed, ended, a flat dish, an unknown variant, a
duplicate or empty variant ID), each a `DomainError` through the global filter, held by the use cases' specs; a
Checkout row for a sold-out variant, `sold-out` already reaching HTTP and the variant's path held by the live day's
specs; the hold released on closing, `ReleasesHolds`' own; a retried variant mark, a domain no-op; 6 and 10, the
new routes requiring authentication, found while building: `@CurrentVendor()` refuses a route without
`JwtAuthGuard`, so removing the guard fails every spec of the file with a 500, the guard already pinned and the row
unable to fail alone.

Then a wide refactor sweep.

## When it lands

An amendment to ADR 0067 for the close reaching Ordering, the pause's routes and the verbs, its route names in the
2026-12-15 and 2026-12-16 amendments updated; one to ADR 0033 for the variant's route and its ID over HTTP. Delete
this file and the slice from item 2, renumbering the rest.
