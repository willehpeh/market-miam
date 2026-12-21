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
  read 550 as anything else. Each `Offering` on the trading day's menu holds it and puts it on
  the line it prices.
- **A vendor under the *franchise en base* has no rate**: the field is absent, not zero, since
  "not applicable" is not a zero rate.

## Consequences

- Rates with two decimals need no change to any event.
- Market Days will need the same notion once the vendor sets rates; `VatRate` moves to
  `shared-kernel` then.

## Amendment (2026-12-13): the receipt's VAT

- **A receipt is worked out from `OrderPlaced`'s lines**, nothing more recorded: `FindReceipt` answers it from the
  day's book, once the payment is taken. The VAT is taken once per rate, on that rate's TTC total, rounded to the nearest cent, half a cent up
  (`VatRate.includedIn`); HT is the difference. An order whose lines carry no rate gets a receipt without VAT,
  carrying the art. 293 B du CGI mention.
- **The seller's identity is not on it**: wherever a receipt is shown, it comes from Market Days' history as it
  stood on the day of the sale, so a vendor's later corrections don't rewrite past receipts. How long that identity
  must outlive the vendor, against ADR 0056's five years, waits on the accountant's K3; the rounding on K8.
- **Rejected:** a receipt recorded at payment, duplicating what the lines already hold; VAT rounded per line, which
  drifts from the closings' totals by rate; a 0 % rate for the *franchise en base*; the seller's identity copied
  onto every order.

## Amendment (2026-12-21): the receipt's seller

- **The seller's identity is read as it stands when the receipt is sent**, replacing the read from history above:
  Ordering's `Sellers` port, answered by the api from Vendors' `FindLegalNotice` (ADR 0080). The receipt goes by email
  as the sale ends (ADR 0078), on the market's date, so it is the identity of the day of the sale.
- **An erased vendor's orders get no receipt**: `Sellers.of` answers an `ErasedSeller`, which issues nothing.
- **It is identified by the order's number with the market's date**, and never titled *facture*; whether it needs a
  number of its own waits on the accountant's K8.
- **Rejected:** a read as of an instant, built for reproducing a past receipt, which no screen does; a receipt
  without its seller; a failing send, holding up every later email.
