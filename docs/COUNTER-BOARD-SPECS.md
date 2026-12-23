# The vendor's counter board: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, *Next*). The vendor's live screen on a tablet in
landscape. Mock-ups, drawn from scratch and agreed step by step: `docs/design/counter-board/` (01 to 04 predate the
word "demande" and say "commande" and "À répondre" where the build says "demande" and "Demandes").

Tried and dropped, 2026-12-22: three columns of the phone's cards (landed and taken off the same day as far too
busy); orders beside dishes; two order columns with the dishes in a tab; a queue with one order in a detail pane
(the vendor prepares after accepting, so accepted orders' lines must stay in view); tickets on a sideways rail; a
keypad always docked.

## Decisions, 2026-12-22 and 23

1. **For the stall during service**, a tablet in landscape on the counter. Narrower screens keep today's tabs.
2. **Wide is 1024 px or more and wider than tall**, learned through a viewport port (`Viewport`, `matchMedia`, a
   fake for specs), switching live on rotation. A 13-inch iPad upright (1024 px wide) keeps the tabs.
3. **The bar**: back, the market's name and "En direct · jusqu'à …", then "Plats", "Saisir un code" (the one filled
   button), the sound's bell and "Pause". It stays live under everything but the keypad.
4. **A narrow left column**: "Demandes" (requests awaiting an answer, each with its minutes left: neutral, amber
   from 5 minutes, red from 2), "Reste à préparer" (a tally of dishes across accepted orders not marked ready,
   formats apart, paid or not), "Remises" with its count.
5. **The board**: accepted orders as tickets, oldest accepted first, two across, three from 1180 px. A ticket: the
   number, the first name, a pill ("Payée", "Paiement…"), the lines in large type, and a foot row with "Remis sans
   code" (a link) and "Prête" (a button). With none, the board says the stall is open.
6. **"Prête" is on the screen only**, lost on a reload, not told to the customer. A marked ticket folds into a
   one-line row under the others ("Prêtes · n · en attente du client": number, first name, lines small, pill,
   "Annuler"), and leaves the tally. An order still in "Paiement…" can be marked. When the ready rows are scrolled
   out of view, a bar pinned to the board's foot says how many and leads to them. Recorded on the server, and told
   to the customer, is for later.
7. **A new request takes the screen**, as a card under the bar: a band "Nouvelle demande · 1 sur 2" with the minutes
   left, the number and first name, the lines large, the total, "Refuser" and "Accepter", and "Plus tard". Oldest
   first; after an answer the card leaves and the next arrives with movement, its buttons inert for about a third
   of a second so a double tap cannot answer it unread; with motion reduced, a cross-fade, the count on the band
   still changing. It shows only while nothing else is open. "Plus tard" puts it back in "Demandes", where it stays
   quiet; a tap on a row of "Demandes" shows it again. The sound keeps its 30 seconds.
8. **The keypad wins over a waiting request.** "Saisir un code" sets waiting requests aside, unanswered, and opens
   the keypad, which says "2 demandes en attente" ("1 demande en attente"); a request arriving while a code is
   typed waits the same way. When the keypad or the code's panel closes, they take the screen again, oldest first;
   one that expired meanwhile comes back as its red notice.
9. **The keypad and its panels are those built on 2026-12-22** (the digits in pairs, the check, green, amber and
   red panels, the tones), as a centred dialog. A right code sends the ticket to "Remises".
10. **A fallen order stays in place, in red, until "Vu"**: an accepted order whose payment failed keeps its ticket
    ("Paiement refusé", "Ne pas préparer"), out of the tally at once; a request cancelled or expired before its
    answer shows red at the top of "Demandes".
11. **"Plats" opens a drawer** from the right, under the bar: the dishes, a tap to mark one sold out or put it
    back, "Modifier le menu" at its foot. The button counts the sold-out ones.
12. **"Remises" opens a dialog**: the handed-over orders, newest first, number, first name, lines, total, time, a
    tag on those handed over without a code. No day's total: the bilan counts money.
13. **Closing the stall, the bilan link, the paused and payments-blocked banners** keep today's behaviour; where
    they sit on the board is not drawn: put it to the owner when reached.

## Specs

All on the live screen through its page object, wide through a fake viewport, asserting by role.

Viewport:
- Wide: no tablist, the board's regions. Narrow or taller than wide: as today. Switching either way is live.

Board:
- A region of accepted orders, each ticket naming its number, first name and lines, oldest accepted first.
- A paid ticket and one whose payment is passing say which.
- With no accepted order, a status says the stall is open.

Prête:
- A ticket's "Prête" marks it (a pressed toggle); marked ones come after the others, in their own named group.
- "Annuler" puts it back in its place.
- A ticket in "Paiement…" can be marked.

Tally:
- Totals each dish across accepted orders, formats apart.
- Leaves out the dishes of tickets marked ready.
- Absent when nothing is left to prepare.

Requests:
- "Demandes" lists the requests awaiting an answer with their minutes left.
- A new request shows by itself as a dialog-like card with its lines, "Refuser" and "Accepter", naming its place
  among those waiting.
- After one is answered, the next oldest shows.
- The incoming card's buttons are disabled for a moment, then live.
- "Plus tard" closes it; it stays listed and does not show by itself again; a tap on its row shows it.
- It does not show while the keypad, a code's panel, the dishes or "Remises" is open, and shows once that closes.
- "Saisir un code" over a showing request opens the keypad, which says how many wait; closing brings it back.

Fallen:
- An accepted order whose payment failed stays on the board as an alert, out of the tally, until "Vu".
- A request cancelled or expired shows as an alert in "Demandes" until "Vu".

Dishes, code, handed over:
- "Plats" opens the dishes; a tap marks one sold out; the button counts them.
- "Saisir un code" opens the keypad (its existing specs, run wide); a right code moves the order to "Remises".
- "Remises" opens the handed-over orders, newest first, saying which went without a code.

Looks, on screenshots at 1024×768, 1180×820 and 390 (unchanged): the columns of tickets, the card, the ready rows
and their pinned bar, the fallen ticket, the drawer. To feel on a device, never checked from a cloud session: the
viewport switch and rotation in a real browser, the card's movement, the height left by Safari's bars on a small
iPad (about 95 px less unless installed to the home screen).

Names agreed in principle, the owner questioning names as ever: `CounterBoard`, `OrderTicket`, `DishTally`,
`IncomingRequest` (the card), `Viewport.isWide()`.

The vendor app keeps, from the first tablet pass, the dialogs centred from 1024 px and every screen but the live one
capped at 640 px.

## Built on the branch, 2026-12-23: what waits for the owner

- **Decision 13, settled 2026-12-23**: the paused and payments-blocked banners stay under the bar; closing the
  stall sits behind a "⋯" menu at the end of the bar. The bilan link never shows on the board: a day that can be
  judged is closed or over, and keeps the tabs at every width, as a closed stall does.
- **An answer held a few seconds** (the phone's "Acceptée · Annuler") shows as a row of "Demandes" with "Annuler";
  the mock-ups did not draw it.
- **"Prête" is a plain button**, not a pressed toggle: a marked ticket becomes a row whose "Annuler" takes it back.
  A ready row has no "Remis sans code".
- **The board is headed "À préparer · n"**, as mock-ups 05, 07 and 08 draw it, not "À remettre".
- **The drawer closes on "Fermer" or "Plats"**, not on a tap beside it.
- **The app's header and footer are hidden on the board**, to give their height to the tickets; signing out is
  reached from the dashboard.
- **Not specified here**: a right code moving its ticket to "Remises" is the store's, covered by its feature spec;
  `WebViewport` has no spec.
