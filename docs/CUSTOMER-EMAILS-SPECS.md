# The customer emails, slice 5, refunds: specs

Temporary: `NEXT_BEHAVIOURS.md`, *Ordering*, item 3, points here; deleted when the slice lands. Slices 1 to 4 landed
2026-12-19 (ADR 0078): `EmailsCustomers` reacts through `CustomerEmails`, one method and value object per email, each
holding an `OrderEmail`, the address from the order's `OrderPlaced` in the day's book, each email built in the api and
sent by `BrevoCustomerEmails` once per order and kind of email.

## Decisions (2026-12-19)

- Every refund emails the customer on `PaymentRefunded`, once Stripe shows it gone through, one email per refund: a
  refund from the Express Dashboard, a forfeited order's, a payment captured by hand's. Rejected: the events ending
  the order (`OrderRefundedInFull`, `OrderForfeitedByVendor`, `OrderCapturedByHand`), which email a forfeited or
  captured order when its refund starts, a failed refund announced, three triggers for one email; this replaces the
  2026-12-14 note naming `OrderRefundedInFull`.
- The day's book tells which: an order ended by its refund (refunded in full, forfeited, captured by hand, as the
  status page's *Commande remboursée*) gets `orderRefunded(OrderRefunded)`, kind `order-refunded`; one still standing
  (a refund in part, any refund after collection) gets `refundMade(RefundMade)`, kind `refund-made`. Rejected: one
  kind with a flag; `partOfOrderRefunded`, wrong for a refund in full after collection; `orderPaymentRefunded`, beside
  the event `PaymentRefunded`.
- The day's book records the refunds that ended their order as it applies each: the one completing a refund in full
  before collection, any of an order forfeited or captured by hand; so a refund handled late, after a later one ended
  the order, still reads as made. Rejected: the book read as it stands when the email goes, which a catch-up gets
  wrong; the book read as of the event's position, which `OrderBooks` can't do (2026-12-19, while building).
- A refund of a payment captured by hand on an order not placed emails nothing: the book has no address for an order
  it never placed. Rejected: keeping a not-placed order's address for it, its email saying *Commande remboursée* where
  the status page says not placed (2026-12-19, while building).
- Both give the refund's amount, so each matches a line of the customer's statement. Rejected: the amount only when
  the order stands.
- Refunds in part adding up to the whole: the last one's email is *order refunded*, with its own amount. Rejected:
  the total refunded, which the book would add up, matching no line of the statement.
- Each refund email is sent once per refund: its `RefundId` travels in the email, and Brevo's key is
  `orderId/kind/refundId`. Rejected: an "occasion" keying every kind, changing the four built for nothing.
- An address no longer readable sends nothing: a refund past midnight, the day's key gone, sends no email of ours
  (plan, *5, the day's key*). A refund failed sends nothing to the customer.
- The words, each with a *Voir ma commande* button to the status page:

  | | Order refunded | Refund made |
  |---|---|---|
  | Subject | Commande remboursée · {stall} | Remboursement de {amount} · {stall} |
  | First line | {stall} vous a remboursé {amount} sur votre carte pour votre commande du {day} ({market}). | the same |
  | Second line | Le remboursement peut mettre quelques jours à apparaître sur votre compte. | the same |

## Specs

Ordering, emails customers, `test/src/ordering/emails-customers`:

1. A refund in full before collection emails *order refunded*: the address from its `OrderPlaced` in the day's book,
   the stall, the day, the status link, the refund and its amount.
2. A forfeited order's refund emails *order refunded*.
3. A payment captured by hand, once refunded, emails *order refunded*.
4. A refund in part before collection emails *refund made*, with its refund and amount.
5. A refund after collection emails *refund made*.
6. Two refunds of one order each email, a refund repeated emailing once; two refunds ending one order, a failed one
   then one made again, each email too.
7. Pin: refunds in part adding up to the whole, the last emails *order refunded* with its own amount.
8. Pin: a refund whose address can no longer be read emails nothing.
8a. A refund of a payment captured by hand on an order not placed is recorded, and emails nothing.

The api, `apps/api/src/app`:

9. `OrderRefundedEmail`: its subject, words, amount and status link.
10. `RefundMadeEmail`: the same.
11. `BrevoCustomerEmails` sends both, each tagged with its kind, under a key of each refund's own.
12. A refund recorded from Stripe's webhook emails its customer (`ordering/customer-emails.spec.ts`).
13. The scenarios: `stripe-troubles`, the refund in full, the refund in part and the payment captured by hand's
    refund each emailed; `day-closed-by-hand`, the forfeited order's refund emailed.
