# The receipt's email: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, *Ordering*, item 3). Grilled 2026-12-21.

## Decisions

1. **Sent when the sale ends**: on `OrderCollected`, `OrderCollectedWithoutCode` and, at the day's end,
   `OrderNotCollected`. Rejected: at the payment, a receipt for a sale later refunded needing a correcting document;
   in the paid email, against ADR 0078.
2. **Its own email on all three events**, beside the hand-over's and the no-show's. Rejected: carried inside those
   emails, three shapes and the no-show's wording holding it back; replacing them, their fact buried.
3. **The seller's identity is read as it stands at the send**, through a port in Ordering answered by the api from
   Vendors' `FindLegalNotice`. The three events fall on the market's date and the day's key dies at midnight, so it is
   the identity of the day of the sale. Amends ADR 0074. Rejected: a read as of an instant, built for reproducing a
   past receipt, which no screen does; the identity copied onto the order (ADR 0074).
4. **No receipt when the seller's identity is gone** (a vendor erased before a catching-up processor sends). Rejected:
   a receipt without its seller; a failing send, blocking every later email.
5. **Identified by the order's number with the market's date.** It carries the seller's legal name, address and
   SIRET, the VAT number or the art. 293 B mention, the market and date, the lines, the total and the VAT by rate
   (`Receipt`, ADR 0074), replies going to the stall. Never titled *facture*. Rejected: a number of its own running
   per vendor, a counter and a record for a rule not shown to apply (the accountant's K8).
6. **The sale as placed**: refunds are not on it, each having its own email. Rejected: refunds listed with the net
   paid, right only for those made first, their VAT the accountant's K6.
7. **The same receipt for a no-show** (the accountant's K10). Rejected: a marked receipt, ahead of the lawyer's A1;
   none until the accountant answers.
8. **Names**: the port `Sellers.of(vendorId)` answers a `Seller`, `IdentifiedSeller` or `ErasedSeller`; the processor
   sends `seller.issue(receipt, emails)`, the erased one doing nothing; the email's value is `ReceiptIssued`, the
   port method `CustomerEmails.receiptIssued`; `InMemorySellers`, and the api's `UpstreamSellers`.

The email says to keep it, as proof of purchase that can't be sent again: copy, checked by hand, read by the lawyer
under E1. It does not say that no copy is kept: the order's lines stay in the log.

## Specs

Ordering, in `test/src/ordering/`:

1. An order collected with its code issues a receipt to its customer: the seller, the order's number and date, the
   lines, the total, the VAT. `OrderCollected` is new to `EmailsCustomers`.
2. An order handed over without its code issues the receipt too; its own email still goes.
3. An order not collected at the day's end issues the receipt too; the no-show's email still goes.
4. An erased seller issues no receipt.
5. A customer whose address is gone gets no receipt.

The api:

6. The Brevo adapter's rows for the receipt: recipient, reply-to to the stall, the send key once per order.
7. One wiring spec through the api objects: a collected order emails a receipt naming the seller as Vendors holds it.

Not specs: `FindLegalNotice` added to the lint list of what Ordering asks Vendors; the wording.

Left out: the art. 293 B mention and the VAT by rate, pinned by `FindReceipt`'s specs, the email carrying `Receipt`
whole; an order refunded in full before collection, which none of the three events can follow. Whether Vendors
answers no legal notice for an erased vendor is checked at spec 4, a spec added only if nothing pins it.

## At landing

Amend ADR 0074 (decision 3) and ADR 0078; the plan's *Customer emails* row, where a hand-over with the code now sends
the receipt; delete this file and the item's line.
