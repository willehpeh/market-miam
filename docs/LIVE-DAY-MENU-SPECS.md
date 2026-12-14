# A sold-out dish put back on the menu, in the live day: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 1 points here until it lands, then the code and its specs hold what
stays.

A dish sold out, taken off the day's menu and put back, comes back available in `MarketDay` and the market day's view,
but not in the live day: `Stand` never prunes its marks on `MarketDayMenuSet`, variant marks included. Ordering reads
the live day, so Checkout refuses as `sold-out` a dish the vendor's screen and the storefront show available.

## Decisions (2026-12-14)

- **The day's menu owns each dish's availability.** `MenuAvailability`, one `DishAvailability` per dish on the menu,
  each holding whether the dish is sold out whole and which of its variants are. Setting the menu keeps the entries
  of the dishes it still carries and starts fresh ones for the rest, so a dish taken off takes its marks with it and
  nothing is pruned. It replaces `SoldOutItems`, `SoldOutVariants` and their `keptBy`.
- **`MarketDay` and `Stand` both hold a `MenuAvailability`** and forward the menu and mark events to its methods, so
  neither fold can drift on availability again. Closed, the pause and the called-off rule stay duplicated, code
  quality item 1.
- **`Menu` stays the plan**: what `SetMarketDayMenu` hands the market day and compares to tell a change.
- **The bilan's outcomes stay where they are** (`ItemOutcomes.keptBy`): only the aggregate prunes them, and the live
  day doesn't read them.
- **Rejected:** pruning in `Stand` too, which leaves the duplication that caused this; one shared fold over separate
  collections, still pruned by hand; `Stand` folding through `MarketDay`, which asks the write model to answer reads
  and keeps the separate collections; the live day reading the market day's view, a poll behind, so Checkout could
  sell a dish just marked sold out; the outcomes on the entries now; the names `DishesOfTheDay`, which reads oddly for
  a day planned ahead, and `Menu` for the stateful one, with the plan renamed `PlannedMenu`.

## Specs

Live day (`test/src/market-days/live-market-day/find-live-market-day.spec.ts`)

1. a dish sold out, taken off the menu and put back, reads available
2. a variant sold out, its dish taken off the menu and put back, reads available
3. a pin: a dish and a variant still on a re-set menu stay sold out, shown red by breaking the code; it stops a green
   that clears every mark when the menu is set

Then the refactor: `MenuAvailability` of `DishAvailability` entries in `MarketDay` and `Stand`, under the write
side's existing pins (a dish sold out again once back on the menu, in `mark-item-as-sold-out.spec.ts`; a variant
likewise, in `mark-variant-as-sold-out.spec.ts`). Then the wide sweep, rewording code quality item 1 to what is
still duplicated.

## When it lands

Delete this file and the backlog item; nothing in the plans or ADRs changes.
