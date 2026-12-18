# Closing the stand and changing a schedule once today's list is clear: specs

Temporary: the last slice of NEXT_BEHAVIOURS.md's *Ordering* item 3, the vendor app, points here until it lands;
then the code and its specs hold it, and this file goes.

The api is built: closing the stand by hand refuses the orders awaiting an answer (`OrderRefusedByClosing`), and a
day closed by hand forfeits, so refunds, its paid orders not collected at its end time (`OrderForfeitedByVendor`); a
day no longer scheduled refuses Checkout as closed and forfeits the same. Reopening before the end time keeps the
paid orders. The vendor app closes the stand on one tap and saves a schedule whatever its market holds today.

## Decisions

Decided 2026-12-18, in place of frame 11's confirmation (decided 2026-12-05) and the warning on unscheduling the
open day (decided 2026-12-13):

1. **Closing the stand and changing a schedule are blocked while today's list isn't clear**: no order awaiting an
   answer, none to hand over. A first iteration: no sheet, no counts, no refund sentence, and no customer refunded
   for being late by a vendor packing up early. Rejected: frame 11's confirmation, closing anyway and refunding at
   the end time; blocking on the orders to hand over alone, closing refusing an order the vendor never saw; the
   orders awaiting an answer told on the button, half the sheet back. A vendor who must leave refunds what they
   cannot hand over from their Stripe, a refund in full before collection ending the order (2026-12-14).
2. **Any change to a market's schedule is blocked while today's list there isn't clear**, read from the same list.
   Rejected: only the changes that drop today, the app working out a schedule's dates as the server does or a new
   question to the api; unscheduling left as it is, its paid orders refunded with nothing said.
3. **The button stays, greyed out, with the notice under it as its description**: *Fermer le stand* on the live
   screen, *Enregistrer* in the schedule's form. Rejected: the button gone, a notice in its place; a live button
   opening a sheet that explains; the block on the markets list's edit link, or there too.
4. **The words**, orders named as the hand-over sheet names them, a part with no orders dropping out, the Stripe
   sentence and its button only with orders to hand over:

   > Avant de fermer, répondez à la n° 14 et remettez la n° 12 et la n° 13. Si vous ne pouvez pas remettre une
   > commande, remboursez-la depuis votre Stripe.
   > [Ouvrir mon Stripe]

   > Ce marché a des commandes en cours aujourd'hui. Avant de le modifier, répondez à la n° 14 et remettez la n° 12
   > et la n° 13. Si vous ne pouvez pas remettre une commande, remboursez-la depuis votre Stripe.
   > [Ouvrir mon Stripe]

Defaults, not grilled: clear means nothing under *Nouvelles* awaiting an answer and nothing under *À remettre* to
hand over; an order ended by Stripe or the payment account awaiting *J'ai compris*, and one under *Remises*, do not
block; the list as the vendor sees it, the tap just made included; a vendor taking no orders, whose list is empty,
sees nothing change, and a list that could not be read decides as last held; *Je ne peux pas venir aujourd'hui*
unchanged, no order existing before the market opens; the api unchanged, only the vendor app refusing.

## Specs

The live screen's page spec (`market-days/live-screen/`):

1. while an order awaits an answer, *Fermer le stand* is greyed out, described by the notice, which names the order
2. while an order is to be handed over, the notice names it and offers *Ouvrir mon Stripe*
3. no *Ouvrir mon Stripe* without an order to hand over
4. *Ouvrir mon Stripe* opens the vendor's Stripe
5. once the list is clear, *Fermer le stand* is live again, orders handed over or awaiting *J'ai compris* included

The schedule form's page spec (`markets/add-schedule.spec.ts`):

6. the form reads today's orders at the schedule's market
7. while today's list there isn't clear, *Enregistrer* is greyed out, described by the notice, which names the
   orders and offers *Ouvrir mon Stripe*
8. another market's orders do not block it, nor does a new schedule

Then the screens by hand, screenshots before and after.
