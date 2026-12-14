# A variant named by its ID, from the live day to the order line: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 1 points here until it lands, then the code and its specs hold what
stays.

Ordering names a variant by its name (ADR 0033's 2026-12-14 amendment), so a variant renamed during the day refuses
the baskets naming it, and after the hold a variant isn't checked unless every variant of its dish is sold out. The
storefront answers `soldOutVariantIds` by variant ID, but its variants carry no `id`: it matches only while every ID
is its name, until the vendor app mints IDs (item 6). No order and no lasting basket is stored yet, so changing the
shape now costs nothing to migrate.

## Decisions (2026-12-14)

- **A basket line carries the variant's ID alone.** The order line takes the variant's name from the trading day, as
  it takes the dish's: `VariantPricing` maps each ID to its name and price.
- **The order line records `variantId` beside `variant`**, which keeps the name, so the receipt, the order list and
  its Postgres view read it as now.
- **After the hold, a variant is checked as a dish is**: one sold out on its own, or no longer offered, refuses the
  order as `sold-out`, so the hold is released and the customer told. `DishOnMenu.isOnSale` takes the basket line.
- **The storefront's variants answer their `id`, and its basket carries it**; showing a sold-out variant stays in
  item 7, matched by `id`.
- **Defaults**: Ordering's `Variant` becomes `VariantId`, refusing an empty value; a request line names its variant
  as `variantId`; the session-kept basket isn't migrated.
- **Rejected:** the basket sending the name beside the ID, which puts the customer's text on the receipt unchecked;
  a nested `variant: { id, name }` or `variantName` on the line, changing every reader for nothing; keeping the
  post-hold rule, whose reason, a renamed variant looking withdrawn, IDs remove; the sold-out variant display in this
  item, ahead of item 7's wireframes; migrating the catalogue's events to give recorded variants minted IDs, since a
  variant recorded without one keeps its name as a stable ID.

## Specs

Ordering, `StartCheckout` (`test/src/ordering/start-checkout/start-checkout.spec.ts`)

1. prices a variant chosen by its ID, the line carrying the ID and the variant's name from the trading day (replaces
   "prices a dish with variants by the variant chosen")
2. refuses as `sold-out` a basket naming a variant ID the dish doesn't offer

Ordering, `PlaceOrder` (`test/src/ordering/place-order/place-order.spec.ts`)

3. does not place an order, as sold out, whose variant sold out on its own while the customer paid
4. does not place an order, as sold out, whose variant the dish stopped offering while the customer paid (reverses
   "places an order whose variant the dish no longer offers, leaving it to the vendor to refuse")
5. places an order whose variant was renamed while the customer paid

Market Days

6. the live day gives each variant its ID (`find-live-market-day.spec.ts`)
7. the customer storefront gives each variant its ID

api, the wiring

8. the trading days price a basket by variant ID from the live day, naming each variant as Market Days does
   (`market-days-trading-days.spec.ts`)
9. a checkout request names each line's variant by `variantId` (`checkout.spec.ts`)
10. the public storefront answers each variant's `id`

Customer app

11. the storefront page puts a chosen format in the basket by its ID
12. the basket names a line after its format's current name, found by ID, so a renamed format shows its new name
13. the checkout request sends each line's `variantId`

Existing variant specs (an empty variant, a variant sold out at Checkout, VAT by variant) move to IDs in the green
that changes their shape, which its commit body says. Then a wide refactor sweep.

## When it lands

Amend ADR 0033: Ordering names a variant by its ID, and "basket and order lines by variant ID" leaves its Rejected
list. Rewrite `docs/ORDERING-PLAN.md`'s "2, checks" row: a variant is checked after the hold. Reword item 7 to match
sold-out variants by `id`. Delete this file and the backlog item.
