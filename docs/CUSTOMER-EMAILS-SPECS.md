# The customer emails, slice 2, the order ending unpaid: specs

Temporary: `NEXT_BEHAVIOURS.md`, *Ordering*, item 3, points here; deleted when the slice lands. Slice 1, the order
received, landed 2026-12-19 (ADR 0078): `EmailsCustomers` reacts to `OrderPlaced` through `CustomerEmails`, the stall
from `Stalls`, the email built in the api (`OrderReceivedEmail`), sent by `BrevoCustomerEmails` once per order and kind
of email by its idempotency key.

## Decisions (2026-12-19)

- One email for every unpaid ending, its reason a value: `CustomerEmails.orderEnded(OrderEnded)`, the reason one of
  `refused` (`OrderRefused`), `closed` (`OrderRefusedByClosing`), `expired` (`OrderExpired`), `cancelled`
  (`OrderCancelled`), `withdrawn` (`OrderWithdrawn`), `released` (`OrderReleased`), `not-placed` (`OrderNotPlaced`).
  The api's email maps each reason to its words by an exhaustive `switch`, a data union crossing a port. Rejected: an
  email per event, six alike; three emails grouped as the customer sees them, a grouping that may not hold.
- The address read from the order's `OrderPlaced` in the day's book, the same stream as the ending, through the store
  that decrypts it; it gives the market day too. Rejected: a view keyed by order ID holding the address, personal
  data outside its stream; the address copied into every ending event.
- The words, the market in brackets after the day as in slice 1, a *Voir ma commande* button to the status page:

  | Reason | Subject | First line |
  |---|---|---|
  | refused | Commande refusée · {stall} | {stall} ne peut pas prendre votre commande pour {day} ({market}). |
  | closed | Commande annulée · {stall} | {stall} a fermé son stand avant d'accepter votre commande pour {day} ({market}). |
  | expired | Commande sans réponse · {stall} | {stall} n'a pas répondu à temps à votre commande pour {day} ({market}). |
  | cancelled | Commande annulée · {stall} | Vous avez annulé votre commande pour {day} ({market}). |
  | withdrawn | Commande annulée · {stall} | {stall} ne peut plus prendre de paiement en ligne : votre commande pour {day} ({market}) est annulée. |
  | released | Commande annulée · {stall} | Votre banque a levé la réservation de votre carte : votre commande pour {day} ({market}) est annulée. |
  | not-placed | Commande non prise · {stall} | {stall} n'a pas pu prendre votre commande pour {day} ({market}) : la carte a changé pendant votre paiement. |

  Every one then: "Votre carte n'est pas débitée : la somme réservée est libérée." Stripe's docs confirm a cancelled
  or lapsed hold frees the amount, but not how soon a card shows it; their 5 to 10 business days are refunds'.
  Rejected: one subject for all, a refusal reading as the customer's own cancel; a timing hint Stripe doesn't make.
- An order not placed is emailed too: `OrderNotPlaced` records the customer's address, encrypted under the day's key,
  but only during its day; one not placed after midnight, Paris time, records none, since the key refuses to encrypt
  then (decided 2026-11-22), and sends nothing. One line for all its reasons, the status page wording each. Rejected:
  no email, the customer reading the status page Stripe sends them to, though they may close it first; a line per
  reason, six to keep in step with the page; lines for sold out and closed alone.
- An order's received and ended emails each go once: the key is made from the order and the kind of email, so the
  fake drops a repeat by both.

## Specs

Ordering, place order, `test/src/ordering/place-order`:

1. An order not placed during its day records the customer's address.
2. An order not placed after midnight, Paris time, records none.
3. Its address is encrypted at rest under the day's key (`order-personal-data.spec`).

Ordering, emails customers, `test/src/ordering/emails-customers`:

4. A refused order emails its customer that it ended, reason `refused`: the address from its `OrderPlaced` in the
   day's book, the stall, the day, the status link.
5. The same for each other ending, a table of rows: `closed`, `expired`, `cancelled`, `withdrawn`, `released`.
6. An order not placed emails its customer, reason `not-placed`, the address from the event itself.
7. An order not placed with no address sends nothing.
8. An address no longer readable sends nothing.
9. An order's received and ended emails both go out.

API:

10. The order ended's email: for each reason, its subject names the stall; the link in its text and its HTML.
11. The Brevo adapter sends it under a key of its own, not the same order's received email's.
12. The wiring: an order refused through the api emails its customer.

Scenario, `market-day`:

13. Tom, refused, and Zoé, expired, emailed, each in a row after the step that ends their order.

Markup: a refused and a not-placed email, screenshots at 390 px and desktop, the words checked by hand.
