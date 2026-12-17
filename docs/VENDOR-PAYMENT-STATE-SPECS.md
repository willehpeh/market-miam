# The vendor's payment state: specs

Temporary: slice 2 of NEXT_BEHAVIOURS.md's *Ordering* item 3, the vendor app, points here until it lands; then the
code and its specs hold it, and this file goes.

## Decisions

Decided 2026-12-17:

1. **The payment in place of the time received**: a card under *À remettre* says *paiement en cours* when accepted,
   *payée* when paid, where an order awaiting an answer says *reçue à 11h42*; frame 3's *acceptée à 11:40 ·* joins it
   with the times, a slice of their own. Rejected: *reçue à 11h42 · paiement en cours*, a line changed again by the
   times; a badge beside the time received, a design frame 3 doesn't have.
2. **The words asserted**, as the header's *en direct* is: the payment is a state, not a message. Rejected: a
   `data-payment` attribute, a test hook the vendor never sees; the label checked by hand alone, a swap going unseen.

Rejected as the slice: the times with it (frames 3 to 5), which need the order list to carry them, twice the specs;
the code input first, a vendor handing over an order without seeing whether it is paid.

## Specs

The live screen's page spec through its page object (`market-days/live-screen/`), on the facade's fake.

1. an accepted order under *À remettre* says *paiement en cours*, in place of when it was received
2. a paid order the same, saying *payée*

Then the screen by hand, screenshots before and after (CLAUDE.md, *Markup changes are seen*), the line against frame 3.
