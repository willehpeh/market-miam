# The customer emails, slice 4, handed over without the code and left uncollected: specs

Temporary: `NEXT_BEHAVIOURS.md`, *Ordering*, item 3, points here; deleted when the slice lands. Slices 1 to 3 landed
2026-12-19 (ADR 0078): `EmailsCustomers` reacts through `CustomerEmails`, one method and value object per email, each
holding an `OrderEmail`, the address from the order's `OrderPlaced` in the day's book, each email built in the api and
sent by `BrevoCustomerEmails` once per order and kind of email.

## Decisions (2026-12-19)

- Only a hand-over without the code emails the customer, so a false one shows to the real customer (plan, *4*).
  Rejected: an email for a hand-over with the code too, which the customer witnessed, the receipt slice their record,
  at a cost to Brevo's 300 a day.
- The customer who didn't collect it replies to the email, which goes to the stall, as every email's reply does; a
  storefront is published only with a legal identity, its contact email the reply address. Rejected: replies to
  Market Miam, one email unlike the rest, with no operator address or anyone to answer it.
- The no-show states only the fact, the no-show clause waiting on the lawyer (A1). Rejected: saying the payment
  stands, ahead of A1; the code, which the paid email carries.
- `orderHandedOverWithoutCode(OrderHandedOverWithoutCode)`, kind `order-handed-over-without-code`, on
  `OrderCollectedWithoutCode`; `orderLeftUncollected(OrderLeftUncollected)`, kind `order-left-uncollected`, on
  `OrderNotCollected`. Two kinds, since an order left uncollected may still be handed over. Rejected:
  `handedOverWithoutCode` and `notCollected`, off the `order…` pattern and beside the event `OrderNotCollected`.
- An address no longer readable sends nothing, as an `OrderNotCollected` handled past midnight on a late market.
- The words, each with a *Voir ma commande* button to the status page:

  | | Handed over without the code | Left uncollected |
  |---|---|---|
  | Subject | Commande remise sans code · {stall} | Commande non retirée · {stall} |
  | First line | {stall} a remis votre commande pour {day} ({market}) sans votre code. | {stall} n'a pas enregistré le retrait de votre commande pour {day} ({market}). |
  | Second line | Si ce n'est pas vous qui l'avez retirée, répondez à cet email : {stall} vous répondra. | Si vous l'avez retirée, ou pour toute question, répondez à cet email : {stall} vous répondra. |

- Frame 8's sentence lands with it: *Remettre la n° {n} sans code ?* tells the vendor the customer is emailed.

## Specs

Ordering, emails customers, `test/src/ordering/emails-customers`:

1. An order handed over without its code emails its customer: the address from its `OrderPlaced` in the day's book,
   the stall, the day, the status link.
2. An order left uncollected emails its customer, the same.
3. An address no longer readable sends nothing, a table of a row for each.

API:

4. The handed over without the code's email: its subject names the stall; the link in its text and its HTML.
5. The left uncollected's email, the same.
6. The Brevo adapter sends each under a key of its own, tagged by its kind, a table of two rows.
7. The wiring: an order handed over without its code through the api, and one left uncollected by the day's-end
   sweep, each email their customer, a table of two rows.

Scenario, `market-day`:

8. Hugo, handed over without the code, emailed in a row after that step; Sami, left uncollected, in a row after the
   day's-end sweep.

Vendor app:

9. Frame 8's sentence, screenshots before and after at 390 px, no spec.

Markup: both emails, screenshots at 390 px and desktop, the words checked by hand.

Rejected: a spec that both go for one order, the fake already dropping a repeat by order and kind.
