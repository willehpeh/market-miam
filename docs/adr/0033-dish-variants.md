# 0033. Dish variants: a dish is flat or variant, never both

Date: 2026-07-24 · Status: Accepted

## Context

Catalogue `Item`s are flat: `name`, optional `description`, one required
`price` (integer cents), optional photo. Vendors need dishes sold *only* as a
set of options — no main style, just variants — each with its own name,
description, and price (e.g. a pizza offered as Margherita / Pepperoni, priced
separately). Storefront is display-only today (dish-card → dish-sheet, no cart).

## Decision

- **A dish is exactly one of two kinds**, hard XOR, aggregate-enforced:
  | Kind | Price | Variants |
  |---|---|---|
  | Flat (today's shape) | one required `ItemPrice` | none |
  | Variant | none | **≥2** |

- **Variant = `{ name, description?, price }`.** `VariantName` mirrors
  `ItemName` (trim, non-empty); reuse `ItemDescription` (optional, unvalidated)
  and `ItemPrice` (integer cents ≥0 — a €0 variant is legal). No per-variant
  photo; the dish's single photo is shared.

- **Atomic lifecycle.** Variants are defined at dish creation and edited as a
  whole — no incremental `AddVariant`/`RemoveVariant` commands. The variant set
  rides in the item's existing add/revise payload.

- **Event evolution is additive, `version` stays 1.**
  `ItemAddedToCatalogue` and `ItemRevised` gain a *second legal payload shape*
  (`variants[]`, no `price`) alongside the flat shape (`price`, no `variants`).
  Old stored events already match the flat shape → replay unchanged, no
  upcaster, no migration. **Tolerant reader**; discriminate on presence:
  `price` → flat, `variants` → variant. Not a `version: 2` — versioning is for
  *breaking* payload changes, this is not one.

- **Toggle on edit.** The "this dish has variants" switch is available on
  create *and* edit, via `ReviseItem`. Flip on → drop the scalar price, require
  ≥2 variants; flip off → drop variants, require a price. Spares a destructive
  delete-and-recreate that would lose the `itemId` and photo.

- **Invariants + new `DomainError`s** (→ 400 via the global filter):
  - XOR: reject a dish with both price and variants, or with neither.
  - `< 2` variants on a variant dish.
  - Duplicate variant names within one dish (name is the selectable identity;
    the future ordering slice references it). Uniqueness is per-dish only.

- **Display-only storefront.** Card + vendor list show **"dès {min} €"** (the
  cheapest variant's price). Sheet shows the optional dish blurb, then the
  variant list — each `name · price · description`. No selection, no cart, no
  "chosen variant" state.

- **Reorder is a form affordance, not a domain concept.** Array order *is*
  display order — preserved through payload, projection, and render, no sorting.
  The vendor arranges rows in the form via **up/down controls** (swap adjacent
  indices). No drag-drop, no `@angular/cdk` dependency.

## Consequences

- **`Item` price becomes optional.** The constructor and `Item` today require
  `ItemPrice`; a variant dish has none. New `Variant` entity/VO and `VariantName`
  VO under `catalogue/item/`.

- **Read model stores the variant array; min price is derived at read.** Add a
  `variants jsonb` column to `catalogue_view_items` and make `price` nullable
  (new migration). No denormalised min-price column to keep in sync. `jsonb`
  (not a child table) because variants are only ever read whole, per dish, never
  queried across dishes — revisit only if that changes.

- **Projection** (`catalogue-view.projection`) and both stores
  (`in-memory-catalogue.views`, `postgres-catalogue.views`) branch on payload
  shape. `ItemPriceChanged` stays flat-only — variant price edits go through
  `ReviseItem` (whole-array atomic).

- **Frontend** (`add-dish.ts`, Signal Forms): toggle + variant editor
  (add/remove rows, up/down reorder, per-row name/price validation, ≥2 gate).
  Customer `DishViewModel` gains variants + the "from" price label; sheet/card
  render accordingly.

- **Deferred** (clean additive later): per-variant photos, incremental variant
  editing, drag-drop reorder. Per-variant sold-out: see the amendment below.

- Builds on ADR 0007 (VO constructor validation), 0008 (no getters — the flat/
  variant self-queries), 0009 (one event per command / vendor-scoped streams),
  0020 (catalogue naming), 0029 (postgres adapters), and the domain-error → 400
  filter (ADR 0045).

## Amendment (2026-12-14): a variant's ID, and a variant sold out on its own

- **A variant takes a stable ID, minted by the vendor app** as it mints a dish's `itemId`; a revision sends back the
  ID of each variant it keeps, so a rename keeps it. `VariantId` refuses an empty value, and two variants of one
  dish with one ID are refused (`DuplicateVariantIdError`). Both events carry `variants[].id`, additively.
- **A variant without an ID takes its name**: one recorded before IDs, and one sent without, until the vendor app
  sends IDs. Names are unique within a dish, so the name serves as an ID. The catalogue view, rebuilt by migration
  0034, and its listing over HTTP give every variant its ID.
- **The ID is part of what a variant is**: a revision changing only a variant's ID is recorded, so a variant deleted
  and added back under its old name is a new variant, and a sold-out mark on the old one no longer applies to it.
- **A dish with variants is marked variant by variant**: `VariantMarkedAsSoldOut` and `VariantMarkedAsAvailable`
  `{ itemId, variantId, marketId, date, time }`. A flat dish keeps `ItemMarkedAsSoldOut`. Whole-dish marks on a dish
  with variants are refused (`DishSoldByVariantError`), except that the whole-dish *available* still lifts a
  whole-dish mark recorded before this, which reads as every variant sold out. A variant mark on a flat dish is
  refused (`DishWithoutVariantsError`), as is a variant the dish doesn't offer (`UnknownVariantError`) and a dish
  retired while on the day's menu (`NoSuchItemError`, whole-dish marks included).
- **The market day checks a mark against the dish as the catalogue holds it then**, read from the catalogue stream:
  one fold of the catalogue per tap, and a variant removed in between leaves a mark that readers ignore.
- **The live day reports each variant sold out or not, and a dish sold out once every variant is.** The read models
  (`MarketDayView` with its Postgres column from migration 0035, `FindMarketDay`, `FindUpcomingMarketDays`, the
  customer storefront) answer `soldOutVariantIds`, each dish's ID to its sold-out variant IDs, beside
  `soldOutItemIds`, which keeps whole-dish marks only.
- **Ordering names a variant by its ID**: a basket line carries the variant's ID alone, and the order line takes the
  variant's name from the trading day, recording `variantId` beside `variant`. The trading day's menu offers a dish,
  or a dish in one variant, leaving out what is sold out, so Checkout refuses a sold-out variant as `sold-out` while
  another sells, and after the hold one sold out or no longer offered refuses the order. A renamed variant still
  sells. The storefront's variants answer their `id`, which its basket and checkout request carry.
- **Rejected:** the server minting variant IDs, which must match revisions by name anyway; an ID derived from the
  name, which a rename breaks; a one-off event or an upcaster giving recorded variants an ID; two levels of marks,
  dish and variant; the menu recording each dish's variants when set, stale once one is added or removed; checking
  against the catalogue's view, a poll behind; the basket sending the variant's name beside its ID, which would put
  the customer's text on the receipt unchecked; a nested `variant: { id, name }` on the order line.

## Amendment (2026-12-16): a variant's mark and ID over HTTP

- **A variant's mark mirrors the dish's**: one idempotent route on the variant's availability under the dish's,
  setting the flag both ways, a retry recording nothing, every refusal a 400 through the global filter. A variant
  recorded before IDs, named by its name, travels URL-encoded.
- **The catalogue's requests carry `variants[].id`**, optional until the vendor app sends it, on adding and revising
  a dish alike.
- **Rejected:** a route per direction, two shapes for one act at dish and variant level; the dish's route taking an
  optional variant ID, the controller choosing by a field.

## Amendment (2026-12-18): a variant marked in the vendor app

- **The live screen's *Plats* lists a row per variant**, named as an order line names it, *Samoussas · 6 pièces*: one
  tap marks it sold out or available on the variant's route, the row moving under *Épuisés* on the tap, queued with
  the dish marks and snapped back silently on failure, as a dish's row is. A variant without an ID is named by its
  name, as the api names it, until the forms send IDs.
- **The bilan prefills *Épuisé* for a dish whose every variant sold out**, as the live day counts a dish sold out.
- **Rejected:** the dish's name as a heading over its variants, greyed in place, two behaviours on one screen and no
  receipt by the move; a sheet of the dish's variants, two taps in a rush; prefilling a dish with any variant sold
  out, claiming the whole dish on one variant.

## Amendment (2026-12-18): the forms mint a variant's ID

- **A variant's ID is minted when its row is created** in the dish's form, as a dish's `itemId` is, and a variant
  already listed keeps the ID the listing gave it, its name for one recorded before IDs. The ID goes with the row:
  renamed or moved, it keeps it; deleted, it goes, so a row added again under the same name is a new variant. A save
  retried after a timeout sends the same IDs.
- **A renamed variant a market prices is confirmed at save.** Market prices name a variant by its name (ADR 0052), so
  a rename drops them; a sheet names each renamed variant, its old name and the markets that priced it, before the
  revision is sent. A variant deleted, or a dish turned to one price, asks nothing.
- **Rejected:** minting at save for rows without an ID, a retry recorded twice replacing new variants and their
  marks; market prices named by variant ID, for now; a line under the renamed row, under the keyboard on a phone.

## Amendment (2026-12-19): the storefront shows a sold-out variant

- **The customer storefront lists a dish with every variant sold out in `soldOutItemIds`**, by the rule the live day
  reads, so the storefront greys it whole as any sold-out dish; `soldOutVariantIds` still names each variant. The
  other read models keep whole-dish marks only in `soldOutItemIds`.
- **The storefront keeps a sold-out variant in place**: disabled in the dish's sheet, with its *Épuisé* pill; a
  chosen one sold out at the refresh says so where *Ajouter au panier* stood; *dès X* reads the lowest price still on
  sale, the lowest of all once every variant is sold out; a basket line of a sold-out variant reads as a sold-out
  dish's.
- **Rejected:** the storefront working out a dish sold out from its variants, a second copy of the rule; hiding a
  sold-out variant; dropping its basket line unsaid; clearing a chosen variant that sells out.
