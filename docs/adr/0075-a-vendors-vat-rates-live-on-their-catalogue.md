# 0075. A vendor's VAT rates live on their catalogue

Date: 2026-12-09 · Status: Accepted

## Context

A vendor who charges VAT sells most dishes at one rate and a few at others. Ordering prices each
line with its dish's rate (ADR 0074), read from Market Days' live day. The vendor sets the rates on
one screen, saved whole.

## Decision

- **The rates are recorded on the catalogue's stream**, as one `VatRatesSet` holding the default
  rate and the rate of each dish that differs from it. The catalogue refuses a rate for a dish it
  doesn't hold, forgets a retired dish's rate, and records nothing when the rates are unchanged.
- **A rate is a `VatRate`, in `shared-kernel`**, from 0 to 20 %, one decimal at most.
- **The catalogue view keeps both**, the default rate and each dish's own, since the screen tells
  them apart; the live day gives a dish its own rate, or else the default, when asked.
- **No rate until the vendor saves**: before, a dish carries none, as under the *franchise en base*.
- **The screen shows groups**: the default rate, then one group for each other rate with its dishes.
  A dish is in one group at most; moving the default to a group's rate folds that group into it.

## Consequences

- Seeing when one dish's rate changed means comparing two `VatRatesSet`s.
- Ordering's lines keep the rate they were placed at, so a later change never rewrites an order.

## Amendment (2026-12-15): rates only from a vendor who charges VAT

- **`SetVatRates` asks the vendor's regime**, from their legal identity on the vendor's stream: the handler loads the
  vendor and hands the catalogue its `VatRegime`, which refuses rates under the *franchise en base*
  (`VendorUnderFranchiseError`). A vendor yet to give their legal identity has declared no regime and is refused too
  (`VatRegimeNotDeclaredError`). Both answer 400, and the screen sends either vendor back to the dashboard.
- **Under franchise, the live day gives no rate**, neither the default nor a dish's own, so rates saved before a
  vendor declared the franchise stay on the catalogue, unused, and come back if they charge VAT again.
- **Rejected:** the regime read from the legal identity's view, a command deciding from a read model; the regime
  copied onto the catalogue's stream; a vendor with no identity allowed, which needs a third, undeclared regime;
  declaring the franchise clearing the rates, a new event and a processor for a change made once in years; refusing
  the declaration while rates are set, which leaves the vendor no way out.
