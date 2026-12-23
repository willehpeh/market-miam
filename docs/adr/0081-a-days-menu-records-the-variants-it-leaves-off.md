# 0081. A day's menu records the variants it leaves off

Date: 2026-12-23 · Status: Accepted

Builds on ADR 0033 (a dish is flat-priced or sold by variant).

## Context

A day's menu was a set of dishes. A vendor bringing only some formats of a dish had to wait for the day and mark the
others sold out, which told customers, and the bilan, that something had run out when it was never brought.

## Decision

`MarketDayMenuSet` and `SetMarketDayMenu` carry `leftOffVariantIds`, dish ID to variant IDs, absent when the day
offers every variant. The menu records what is left off, not what is offered: a dish put on the menu offers all its
variants, a variant added to the dish later is on the days already prepared, and events recorded before this
decision read as leaving nothing off.

The command refuses a variant the dish does not have, variants left off for a dish not on the menu, and a dish kept
with every variant left off. A left-off variant cannot be marked sold out.

A day's reads carry only the variants its menu offers: the vendor's day (which also answers `leftOffVariantIds`,
for the editor), the customer's storefront, and the live day Ordering takes its offerings from. So a left-off
variant cannot be ordered, with no rule added to Ordering.

## Consequences

- A day's choice is that day's only; nothing carries to the next.
- A dish is sold out once every variant on the menu is.
- `market_day_views` gains `left_off_variants` (migration 0040).
- Recording the variants offered instead was rejected: a variant created later would be silently missing from the
  days already prepared.
