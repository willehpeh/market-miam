# The storefront's status page, slice (c1), sold-out variants: specs

Temporary: `NEXT_BEHAVIOURS.md`, *Ordering*, item 3, points here; deleted when the slice lands. *Check out* already
refuses a sold-out variant (ADR 0033); the storefront already carries `soldOutVariantIds`, unread.

## Decisions (2026-12-19)

- A dish with every variant sold out is listed among `soldOutItemIds` by Market Days, with `isSoldOutAcross`, the rule
  the live screen reads; the card, the sheet and the basket then grey it as any sold-out dish. Rejected: the
  storefront working it out from `soldOutVariantIds`, a second copy of the rule.
- A sold-out variant stays in place in the sheet, its radio disabled, greyed, with the card's *Épuisé* pill (decisions
  7 and 20). Rejected: hiding it, formats moving between two refreshes.
- A basket line whose variant sold out reads as a sold-out dish's: struck, *Épuisé*, *Retirer*, and the existing alert
  holding *Commander* back. Rejected: dropping the line unsaid.
- *dès X* reads the lowest price still on sale; with every variant sold out, the lowest of all. Rejected: the
  catalogue's lowest, a price the customer cannot pay.
- A chosen variant that sells out at the refresh stays checked, disabled, and the sheet says so where the stepper or
  *Ajouter au panier* stood. Rejected: clearing the choice, undone unsaid.

## Specs

Market Days use case, `test/src/market-days`, find customer storefront:

1. A dish with every variant sold out is listed among the sold-out dishes.
2. A dish with one variant sold out is not: a pin.

API:

3. The public storefront's answer lists a dish with every variant sold out, and its variants: a pin on the wiring.

Storefront, view model:

4. A variant listed in `soldOutVariantIds` reads sold out, the dish's others not.
5. *dès X* is the lowest price among the variants still on sale.
6. With every variant sold out, the lowest of all.

Storefront, basket contract:

7. A line whose variant sold out reads sold out, the dish's other variants' lines not.

Storefront, storefront page, the sheet:

8. A sold-out variant's radio is disabled, described by its pill.
9. A chosen variant sold out at the refresh stays checked and disabled; no *Ajouter au panier*, a status in its place.
10. The same for a variant in the basket: the stepper gives way to the status.

Markup: the sheet and the basket, screenshots before and after, the words checked by hand.
