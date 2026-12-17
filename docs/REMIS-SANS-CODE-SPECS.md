# *Remis sans code*: specs

Temporary: the first slice of NEXT_BEHAVIOURS.md's *Ordering* item 3, the vendor app, points here until it lands; then
the code and its specs hold it, and this file goes.

The api is built: `POST /api/orders/today/:marketId/:orderId/hand-over-without-code` answers 204, does nothing for an
order already collected, and refuses one not paid.

## Decisions

Decided 2026-12-17:

1. **The jumping card held**: a card moving into the paid group as its payment lands may slide another under the
   thumb; frame 8's confirmation, naming the order and its dishes, turns that mistap into one tap on *Annuler*.
   Held in the backlog until a pilot vendor reports a mistap. Rejected: the move animated by view transitions, which
   Angular wires only into the router and which stops no tap; the list held still 2 seconds after a touch, a frozen
   copy on a timer.
2. **The order leaves *À remettre* at once** on *Remettre sans code*, the store remembering the hand-over by order as
   it does a held answer, so a poll not yet caught up doesn't bring it back; a send that fails puts the card back with
   an alert, the link offered again. Rejected: the card greyed *remise en cours* until a poll shows it collected,
   lingering after the food is handed over; greyed until *J’ai compris*, a tap more per hand-over.
3. ***Remises · n***, last on the screen, collapsed under a disclosure, listing collected orders by number, an order
   collected without a code saying *remise sans code*; with none, no group. Code entry hands over into it later; the
   time handed over waits on the times' slice. Rejected: the group always open, pushing the rest down all day; a
   slice of its own, the card vanishing meanwhile.
4. **No email sentence** in frame 8's dialog until the customer emails land (item 5): the screen never promises what
   isn't sent. Rejected: the sentence as drawn, no real vendor seeing it before item 5.

Defaults, not grilled: the dialog a native modal `<dialog>`; *remise sans code* asserted as the words, as *payée* is;
any failed send counted alike, a 409 from a refund landed meanwhile included, the next poll showing the order's state.

## Specs

The live screen's page spec through its page object (`market-days/live-screen/`), on the facade's fake:

1. a paid order offers *Remis sans code*; one whose payment is under way doesn't
2. *Remis sans code* asks to confirm, in a dialog showing the order's number and dishes
3. *Annuler* closes the dialog, the order left to hand over
4. *Remettre sans code* moves the order from *À remettre* into *Remises*
5. *Remises · n* comes last, collapsed, collected orders by number; with none, no group
6. an order collected without a code says *remise sans code*
7. a hand-over that fails puts the card back under *À remettre*, with an alert and the link

The orders contract, run against the fake and the store:

8. a hand-over collects the order at once, before any poll
9. a poll still showing it paid doesn't bring it back
10. a send that fails returns the order, unsent

The feature spec, from the store down to `HttpTestingController`:

11. a hand-over posts to `/api/orders/today/:marketId/:orderId/hand-over-without-code`

Then the screen by hand, screenshots before and after (CLAUDE.md, *Markup changes are seen*), against frame 8.
