# A dish with variants marked variant by variant: specs

Temporary: the slice of NEXT_BEHAVIOURS.md's *Ordering* item 3, the vendor app, points here until it lands; then the
code and its specs hold it, and this file goes.

The api is built (ADR 0033, amendments of 2026-12-14 and 2026-12-16): `PUT
/api/market-days/:marketId/:date/items/:itemId/variants/:variantId/availability` takes `{ soldOut }`, a variant named
by its name before IDs travelling URL-encoded; the day answers `soldOutVariantIds`, each dish's ID to its sold-out
variant IDs; the catalogue's listing gives every variant its `id`. A whole-dish mark on a dish with variants is
refused (`DishSoldByVariantError`), so *Plats* cannot mark one today: its row moves, then snaps back.

## Decisions

Decided 2026-12-18:

1. **Two slices, *Plats* first**, then the forms minting each variant's ID and sending it back on a revision. *Plats*
   reads each variant's ID from the catalogue's listing, which gives every variant one, its name until the forms send
   IDs. Rejected: the forms first, leaving the broken tap a slice longer; both in one slice, twice the size for two
   things sharing only the ID. Until the forms land, a variant renamed during a market day loses its mark.
2. **One row per variant**, named as an order line names it, *Samoussas · 6 pièces*: one tap each, moving under
   *Épuisés* as a dish's row does. Rejected: the dish's name as a heading over its variants, greyed in place, two
   behaviours on one screen and no receipt by the move; a sheet of the dish's variants, two taps in a rush.
3. **The bilan pre-fills *Épuisé* for a dish whose every variant sold out**, as the live day counts a dish sold out.
   Rejected: any variant sold out, claiming a whole dish sold out on one variant (decision 73 judges the dish whole);
   none, leaving to the vendor the dish most worth pre-filling.

Defaults, not grilled: a variant's mark as a dish's, the row moving on the tap, queued, a failure snapping it back
silently, focus following the row and the move announced (live-mode decisions 7, 22); rows in the catalogue's order, a
dish's variants in its own; the menu editor still a row per dish.

## Specs

The live screen's page spec (`market-days/live-screen/`), on the market day's fake:

1. a dish with variants lists one row per variant, named *Samoussas · 6 pièces*, in the dish's order
2. a tap on a variant's row marks that variant sold out, the row moving under *Épuisés*, the dish's other variants
   staying
3. a tap on a sold-out variant's row marks it available again
4. a variant the day reports sold out opens under *Épuisés*
5. focus follows the variant's row as it moves, and the move is announced

The bilan's page spec:

6. a dish whose every variant sold out is pre-filled *Épuisé*
7. a dish with only some of its variants sold out is left unanswered

The market days feature spec, the store down to `HttpTestingController` (`market-days/market-day.spec.ts`):

8. a variant's mark puts `{ soldOut: true }` on the variant's availability route, its ID URL-encoded
9. a restore goes through the same route, `{ soldOut: false }`
10. the variant moves before the request settles, and the day is not read again
11. a failed mark snaps the variant back
12. marks on variants queue behind those in flight, dishes' included

Then the screen by hand, screenshots before and after.
