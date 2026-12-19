# The storefront's status page, slice (b), the customer's cancel: specs

Temporary: `NEXT_BEHAVIOURS.md`, *Ordering*, item 3, points here; deleted when the slice lands. The api's cancel is
built (`cancel-order`, `customer-order.spec`): 204 cancelled, 409 once the vendor's acceptance has reached it or the
order is closed, 429 past the rate limit.

## Decisions (2026-12-19)

- Two taps in place: *Annuler la commande* turns into *Oui, annuler* beside *Garder ma commande*. Rejected: one tap,
  a mistap losing the order; a confirmation dialog, a modal on a phone with *Annuler* meaning two things.
- Too late (409): the order asked again at once, its new frame shown, and an alert that the cancel came too late.
  Rejected: the new frame alone, easy to miss; the alert alone, the frame disagreeing for up to 30 seconds.
- Not sent (a lost connection, a 500, a 429): an alert, the frame kept, the button back to its first state. Rejected:
  retrying by itself, a late cancel surprising a vendor about to accept; saying nothing.
- No optimistic update: a 409 is a normal outcome, racing the vendor's acceptance, and a wrong *cancelled* costs the
  customer money. The confirm button is disabled while the cancel is in flight.
- After a 204 the page marks the order cancelled itself, its lines kept, the 204 being the api's confirmation; no
  request spent asking again. Rejected: asking again, a failed request leaving frame 2 up to 30 seconds.
- The cancel only in frame 2: the api refuses it once accepted, and an order not yet known can't be cancelled.
- The page object finds the three buttons by their names, as the basket's finds *Commander*; messages by role.

## Specs

Storefront, feature spec (the facade down to `HttpTestingController`), the facade gaining `cancel()` and a
`cancellation` signal: idle, sending, too late, not sent.

1. Cancels the order it follows; on 204 holds it cancelled, its lines kept, and asks no more.
2. Holds the cancel as sending until the api answers.
3. On a 409, asks for the order again at once, holds its answer, and the cancel as too late.
4. On a lost connection, a 500 or a 429, keeps the order it holds and the cancel as not sent.
5. Forgets an earlier too late or not sent once it cancels again, or follows another order.

Storefront, page spec (a fake facade recording `cancel()`, its `cancellation` set by the spec):

6. Offers the cancel only in frame 2.
7. A first tap asks to confirm and cancels nothing; the confirm cancels.
8. *Garder ma commande* brings back the first button, cancelling nothing.
9. The confirm is disabled while the cancel is sending.
10. Alerts when the cancel came too late.
11. Alerts when the cancel was not sent, the first button shown again.

Markup: the button in frame 2's dashed place and its confirm state, screenshots before and after, the words checked by
hand.

Built 2026-12-19, every spec green; waiting on the owner to land.
