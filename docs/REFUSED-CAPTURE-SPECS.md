# A refused capture

Temporary: the specs and decisions of backlog item 2 (*Important*), deleted when it lands.

## Decisions (2027-01-01)

- the order is ended as unpaid at once, the processor recording Stripe's refusal itself, an exception to R2;
  only on named codes that mean the card or the hold is gone, `card_declined` first, their exact list checked
  against Stripe's docs; any other refusal stays set aside for the operator, as today, so a fault in a request
  cannot end every order
- `CaptureRefused`, then `OrderLeftUnpaid`, state `unpaid`; the processor's command `RecordCaptureRefused`
- the customer is told, on the status page and in the ending email, a reason of its own: the bank refused the
  payment, nothing was charged, order again or pay at the stall; never why the bank refused
- the vendor sees the red alert of an order fallen through after acceptance, in its own words, not to hand over,
  held until *Vu*
- the hold is released, a hold already gone counting as released; the release's trace says whether one was found
- `payment_intent.payment_failed` is not subscribed; to look for after the first real refusal, and add then
- a payment that still arrives for an order left unpaid is refunded, as one captured by hand after a closure is
- rejected: a retry offered to the vendor; only telling people while the order stays accepted; the stall's own
  refusal shown to the customer; the request's sound or an email for the vendor; setting aside a release that
  finds no hold
- for the lawyer's reading of A1: the CGV say the card is charged at acceptance, not what follows a refusal

## Wordings (agreed 2027-01-01)

- vendor's alert: *Paiement refusé*; the pill stays *Ne pas préparer*, as for every order fallen through
- the customer's page while the payment is taken, today *Le paiement passe, votre code arrive.*: *Paiement en cours…*
- the customer's page once refused: *Paiement refusé*, *Votre commande est annulée.*, *Rien n'a été débité.*, with
  *Retour à la vitrine*
- the email: title and subject *Paiement refusé*; *Votre banque a refusé le paiement : votre commande pour* the day
  and market *est annulée.*; then the ending emails' line on the card

## Specs

`test`:

1. A capture Stripe refuses as `card_declined` records `CaptureRefused` then `OrderLeftUnpaid`, for that order alone
   of two accepted.
2. A refusal with any other code records nothing and fails the try, as today. A pin.
3. An outage still waits and is tried again. A pin.
4. The order's list shows it as `unpaid`; the customer's status says so with its reason.
5. The hold of an order left unpaid is released.
6. A release that finds no hold counts as released.
7. The customer's ending email goes out with the refused payment as its reason.
8. A payment that arrives for an order left unpaid is refunded.
9. Recording the same refusal twice records it once.

Contract, api and screens:

10. The payments contract, fake and Stripe's adapter: a named refusal is told from any other. The fake learns to
    refuse a capture; the adapter is covered on the fake Stripe, the sandbox being unable to refuse.
11. Api: an accepted order whose capture is refused reads as unpaid on the vendor's list and the customer's status.
    Wiring only.
12. Vendor app: the ticket shows the fallen-order alert for an unpaid order, held until *Vu*.
13. Storefront: the order's page shows the unpaid frame, with no code.

## Where the build stands

The thirteen specs are built on the branch; nothing is on `main`. CI's steps, the container specs, the scenarios and
the sandbox contracts passed on 2027-01-01.

How it was built, for the owner to question:

- the payments port answers a capture as `captured` or `declined`, and still throws for any other refusal; the
  processor asks for `RecordCaptureRefused` on `declined`, taking the time from the clock
- `declined` is Stripe's `card_declined` alone. Stripe's error-codes page names `charge_expired_for_capture` and
  `capture_charge_authorization_expired` for an authorization that expired, and no page read says which codes a
  capture answers, nor what becomes of the hold after a declined capture: those two codes, and
  `payment_intent_unexpected_state` with the payment cancelled, stay set aside until the owner says
- a release that finds the hold already gone writes a span, `hold already gone`, with the payment; one that finds
  the hold writes none
- a payment arriving for an order left unpaid is recorded as captured by hand, which the existing processor refunds
- the sandbox cannot decline a capture: the fake Stripe carries the case

At landing: the plan's R2, Q5 and flow rows and ADR 0082 amended; this file and the item deleted; the screens seen on
a device.

Wordings are checked by hand, never asserted by a spec.
