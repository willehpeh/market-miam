# 0074. A line's VAT rate is held in basis points

Date: 2026-12-08 · Status: Accepted

## Context

Every total shows VAT by rate, so each line of an order carries its dish's rate, recorded in
`OrderPlaced` for good. The rates offered today have one decimal at most (5,5 %), but the law can
change, and a float rounds.

## Decision

- **A rate is a whole number of basis points**: 5,5 % is 550. In data (lines, events, the page
  sent to Stripe) the field is named for its unit, `vatBasisPoints`; prices stay in cents, as they
  have always been, under their own names.
- **Inside Ordering it is a `VatRate`**, made only by `VatRate.fromBasisPoints`, so no call site can
  read 550 as anything else. `DishOnSale` holds it and puts it on each line it prices.
- **A vendor under the *franchise en base* has no rate**: the field is absent, not zero, since
  "not applicable" is not a zero rate.

## Consequences

- Rates with two decimals need no change to any event.
- Market Days will need the same notion once the vendor sets rates; `VatRate` moves to
  `shared-kernel` then.
