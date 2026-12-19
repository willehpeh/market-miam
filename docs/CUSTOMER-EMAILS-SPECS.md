# The customer emails, slice 3, the order paid with its code: specs

Temporary: `NEXT_BEHAVIOURS.md`, *Ordering*, item 3, points here; deleted when the slice lands. Slices 1 and 2 landed
2026-12-19 (ADR 0078): `EmailsCustomers` reacts through `CustomerEmails`, one method and value object per email, the
address from the order's `OrderPlaced` in the day's book, each email built in the api and sent by
`BrevoCustomerEmails` once per order and kind of email.

## Decisions (2026-12-19)

- Sent on `PaymentTaken`, where the code first exists and the money is captured; its code read from the event, its
  address from the order's `OrderPlaced` in the day's book. A code or an address no longer readable sends nothing.
  Rejected: `OrderAccepted`, which has no code yet and would need a second email to carry it.
- `CustomerEmails.orderPaid(OrderPaid)`, kind `order-paid`, the code a `CollectionCode`. Rejected: `codeIssued`,
  naming what it carries rather than what happened; `paymentTaken`, the event's own name.
- The words, the code in pairs and the sentence after it as the status page has them:

  | Part | Words |
  |---|---|
  | Subject | Commande acceptée · {stall} |
  | First line | {stall} a accepté votre commande pour {day} ({market}). Votre carte est débitée. |
  | Code | Votre code de retrait : **12 34 56** |
  | Then | Montrez ce code au stand de {stall} pour retirer votre commande. |
  | Button | Voir ma commande |

  Rejected: the amount debited, which the receipt slice carries; the code in threes and words of the email's own,
  a second form to keep in step with the page.

## Specs

Ordering, emails customers, `test/src/ordering/emails-customers`:

1. A paid order emails its customer its code: the address from its `OrderPlaced` in the day's book, the stall, the
   day, the code from `PaymentTaken`, the status link.
2. An address or a code no longer readable sends nothing, a table of two rows.

API:

3. The order paid's email: its subject names the stall; the code in pairs and the link in its text and its HTML.
4. The Brevo adapter sends it under a key of its own, tagged `order-paid`.
5. The wiring: an order accepted through the api, its payment taken, emails its customer.

Scenario, `market-day`:

6. Each accepted customer at Sceaux emailed under their stall's name, in a row after the step that answers them.

Markup: the paid email, screenshots at 390 px and desktop, the words checked by hand.

Rejected: a spec that received and paid each go once, the fake already dropping a repeat by order and kind.
