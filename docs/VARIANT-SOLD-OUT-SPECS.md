# A variant sold out on its own: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 1 points here until it lands, then the ADR and the plan hold what stays.

*Grande* gone while *Petite* sells. The screen says *format*; the code says variant.

## Decisions (2026-12-14)

- **Variants take a stable ID, minted by the vendor app**, as it mints a dish's `itemId`; a revision sends back the
  ID of each variant it keeps, so a rename keeps it. Rejected: the server minting it, which must match revisions by
  name or by an ID the app sends anyway; an ID derived from the name, which a rename breaks (2026-12-05).
- **A variant without an ID takes its name**: one recorded before IDs, and one sent without, until the vendor app
  sends IDs (item 7). Names are unique within a dish (`DuplicateVariantNameError`, since variants began), and a
  variant is always named with its dish, so the name serves as an ID; a new variant's UUID can't take a renamed one's
  old name. `VariantId` refuses an empty value; two variants with one ID are refused (`DuplicateVariantIdError`).
  Rejected: a one-off event giving each recorded variant a UUID; an upcaster, which the event store doesn't have.
- **Variants only, on a dish with variants**: `MarkVariantAsSoldOut` and `MarkVariantAsAvailable` record
  `VariantMarkedAsSoldOut` and `VariantMarkedAsAvailable { itemId, variantId, marketId, date, time }`; a flat dish
  keeps `ItemMarkedAsSoldOut`, its one variant being its item ID. Such a dish reads sold out once every variant is.
  Rejected: two levels, the dish and its variants each marked; the whole-dish mark as a shortcut recording each
  variant's.
- **A whole-dish mark already standing on a dish with variants** reads as every variant sold out, and the whole-dish
  *available* still lifts it; otherwise whole-dish marks on such a dish are refused.
- **The handlers read the dish from the catalogue stream**, the market day checking marks against the variants the
  dish has at that moment. Costs accepted: one fold of the catalogue per tap; two streams read, one written, a variant
  removed in between leaving a mark readers ignore. Rejected: the menu recording each dish's variants when set, stale
  once a variant is added or removed; the catalogue's view, a poll behind; no check.
- **Refusals**: `DishSoldByVariantError` (a whole-dish mark on a dish with variants), `DishWithoutVariantsError` (a
  variant mark on a flat dish), `UnknownVariantError` (a variant the dish doesn't offer), `NoSuchItemError` (a dish
  retired while on today's menu, item marks included); `ItemNotPlannedError`, `MarketDayNotTodayError` and
  `MarketDayClosedError` as for a dish. A repeated mark records nothing.
- **Ordering names a variant by its name**, as now, and learns from the live day which are sold out; Checkout refuses
  one as `sold-out`. A variant renamed in the minutes before Checkout is refused as sold out, as today. Rejected:
  basket and order lines by variant ID, changing `StartCheckout`, `OrderPlaced` and the storefront's basket.
- **Every read model carrying a dish's mark learns variant marks**: the catalogue view's variant IDs, the live day,
  `MarketDayView` (Postgres included), `FindMarketDay`, `FindUpcomingMarketDays`, the customer storefront.
- **Elsewhere**: the api's variant marks and an optional `id` on its catalogue requests (item 6); the vendor app's
  forms minting IDs and its marks per variant (item 7); the storefront showing a sold-out variant (item 8).

## Specs

Catalogue (`add-item-to-catalogue`, `revise-item`)

1. a dish added with variants records each variant's `id`
2. a variant added without an ID takes its name
3. a revision records each variant's ID, a renamed variant keeping it
4. a variant revised without an ID takes its name
5. a revision repeating a dish recorded without IDs, names as IDs, records nothing
6. `VariantId` refuses an empty value
7. two variants with one ID are refused, `DuplicateVariantIdError`

Catalogue view

8. the view gives each variant its ID, its name for one recorded without
9. a contract row: both stores keep each variant's ID; a migration rewinds the view to rebuild it

`MarkVariantAsSoldOut`

10. records `VariantMarkedAsSoldOut { itemId, variantId, marketId, date, time }`
11. a repeat records nothing
12. a flat dish is refused, `DishWithoutVariantsError`
13. a variant the dish doesn't offer is refused, `UnknownVariantError`
14. a dish retired while on the menu is refused, `NoSuchItemError`
15. a dish not on the menu, a day not today, a day closed by hand: refused as for a dish

`MarkVariantAsAvailable`

16. records `VariantMarkedAsAvailable` for a sold-out variant
17. a variant not sold out records nothing
18. refused as in 12–15

Whole-dish marks

19. on a dish with variants, both refused, `DishSoldByVariantError`
20. the whole-dish *available* lifts a whole-dish mark standing on a dish with variants
21. a dish retired while on the menu is refused, `NoSuchItemError`
22. a dish taken off the menu and put back comes back with no variant sold out

Live day

23. each variant reported sold out or not
24. a dish reads sold out once every variant is
25. a standing whole-dish mark on a dish with variants reads as every variant sold out

`MarketDayView` and its queries

26. the projection records sold-out variants; available removes one
27. contract rows: variant marks kept, cleared on available, dropped when the dish leaves the menu; a Postgres column
    and migration
28. `FindMarketDay` and `FindUpcomingMarketDays` answer per variant
29. the customer storefront answers per variant

Ordering and the api

30. `StartCheckout` refuses a basket with a sold-out variant as `sold-out`; another variant of the dish sells
31. the api's `MarketDaysTradingDays` passes each variant's mark from the live day

## Open, found while building (2026-12-14)

- A revision changing only a variant's ID is recorded, `Variant.equals` comparing IDs; built, between specs 4 and 5,
  since spec 5 means nothing otherwise. A variant deleted and re-added under its old name gets a new ID.
- The read models answer `soldOutVariantIds`, each dish's ID to its sold-out variant IDs, beside `soldOutItemIds`,
  rather than a flag on each variant; `soldOutItemIds` keeps whole-dish marks only, so a dish with every variant
  sold out is not in it (the live day alone reads it sold out, spec 24).
- The catalogue listing over HTTP now shows each variant's `id`, its name for one recorded without.

## When it lands

Amend ADR 0033 (variants take an ID, the name standing in for one recorded without) and the plan's *2, checks* row
(a variant sold out on its own refuses as `sold-out`).
