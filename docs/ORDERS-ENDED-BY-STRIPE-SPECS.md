# Orders ended by Stripe or the payment account: specs

Temporary: the first slice of NEXT_BEHAVIOURS.md's *Ordering* item 3, the vendor app, points here until it lands; then
the code and its specs hold it, and this file goes.

The order list carries `released`, `captured-by-hand` and `withdrawn`; the live screen hides them, and drops its tabs,
and stops reading the list, once the account stops taking payments.

## Decisions

Decided 2026-12-18:

1. **All three in one slice**: the two Stripe endings, and the withdrawn orders with the screen kept and its banner.
   Rejected: the Stripe endings first, the withdrawn after; the withdrawn first, the rarest and the most to design.
2. **Each in place, greyed** as a cancelled order is, its reason and *J’ai compris*: one captured by hand or withdrawn
   under *Nouvelles*, the only orders they end awaiting an answer; one released under *À remettre* when it had been
   accepted, by its `acceptedAt`, under *Nouvelles* otherwise. Rejected: every released order under *Nouvelles*, an
   accepted one jumping groups.
3. **The reasons**, asserted as words, no time, the list holding none:

   | Ending | Reason |
   |---|---|
   | released | Paiement annulé. Rien n’est débité. |
   | captured by hand | Encaissée depuis Stripe sans avoir été acceptée : remboursée. |
   | withdrawn | Retirée : votre compte ne prend plus de paiements. Rien n’est débité. |

   Rejected: short labels, *Remboursée* alone reading as the vendor's own refund.
4. **The tabs kept, and the list read, while the day lists orders** once the account stops: paid orders are still to
   hand over. Rejected: the tabs kept all day, an empty *Commandes* never to fill.
5. **The banner** above the tabs, on the live screen, found by role, with *Ouvrir mon Stripe*:

   > **Les paiements sont bloqués sur votre compte Stripe.**
   > Vous ne recevez plus de commandes. Celles déjà payées sont à remettre comme d’habitude.

   The dashboard's waits on item 5, with the push. Rejected: the words alone, the vendor left to find Stripe; a first
   wording speaking of orders closed, telling Stripe would say what to do.

## Specs

The live screen's page spec through its page object (`market-days/live-screen/`), on the facades' fakes:

1. an order awaiting an answer whose hold was released stays under *Nouvelles*, greyed, its reason, *J’ai compris*
2. one released once accepted stays greyed under *À remettre*, the same
3. an order whose payment was captured by hand says why under *Nouvelles*
4. a withdrawn order says why under *Nouvelles*
5. the screen keeps its tabs once the account stops taking payments, while the day lists orders
6. it then shows the banner above the tabs
7. the banner's *Ouvrir mon Stripe* opens the vendor's Stripe

The feature spec, from the store down to `HttpTestingController`:

8. the list keeps being read once the account stops, while the market's list holds orders

Then the screen by hand, screenshots before and after.
