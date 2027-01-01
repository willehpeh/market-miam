# Orders opened late and stopped early

Temporary: the specs, decisions and wordings of backlog item 1 (*Important*), deleted when it lands. Linear: REA-136.

## Why

A market day opens for orders by the clock. A vendor running late cannot stop orders before the market opens: the
api accepts a pause then, the vendor app does not offer it, and orders placed meanwhile expire after 15 minutes. A
vendor packing up wants no new orders while the ones in hand are collected.

## Decisions (2026-12-31)

- a pause can be set before opening; a timed one counts from the opening time, 15 minutes meaning opening + 15,
  with no choice offered; one until resumed means the vendor opens orders by hand, both offered
- before opening, the same control as the pause with words of its own, reached from the "⋯" menu, a sheet
  stating the opening time, from opening + 15 in steps of 5, down to + 5 and up to the market's end; changed or cancelled
  before the market opens, a new choice replacing the old
- the storefront says nothing new before opening; from the opening the pause's line does the work
- stopping orders before packing up is a pause to the market's end, a third choice always in the pause's sheet,
  *jusqu'à la fin du marché*: same command, same event, *Reprendre* still offered
- the storefront then says orders are over for today and the stall is still there, in its status line and its
  basket, told from the pause's end and the market's, with no new event
- wordings agreed 2026-12-31, checked by hand, never asserted by a spec. Before opening, in the "⋯" menu:
  *Repousser le début des commandes*. Its sheet: that heading; *Le marché ouvre à 8h, mais votre vitrine reste
  fermée aux commandes jusqu'au moment choisi.*; *Commandes à partir de* 8h15, *15 min après l'ouverture du
  marché*; *Ouverture manuelle*; *Annuler*, *Confirmer*; and, once a late opening is set, a quiet *Rétablir
  l'heure normale* that undoes it at once. Its banner: *Commandes à partir de 8h15* or *Ouverture manuelle*,
  with *Modifier* before the market opens, reopening the sheet, and *Ouvrir maintenant* after. The
  pause's third choice: *Jusqu'à la fin du marché*, *fin des commandes pour aujourd'hui*, the button still
  *Mettre en pause*; its banner *Fin des commandes pour aujourd'hui*, with *Reprendre*. The storefront's status
  line and the basket's note: *Fin des commandes en ligne*, the basket adding *Chez Acme Traiteur est au marché
  jusqu'à 13h.*
- seen in the mock-ups: at 390 px the stepper drops under *Commandes à partir de*
- rejected: an act of its own for the end of the day; folding it into closing the stand, which refunds paid
  orders left uncollected; orders opening only once the vendor arrives; a time only before opening; an opening by
  hand that reopens by itself; the choice preselected or prompted near the end of the day
- "to the end of the market" is a pause length of its own, beside "for minutes" and "until resumed": the server, which
  knows the market's end, works out the instant. Rejected: minutes counted by the phone
- the by-hand banner reads *Ouverture manuelle*, shortened from the first wording for its width
- found while building: the vendor's banner can only tell a late opening from a pause, once the market is open, by
  when the pause was set, so the day's pause answers `since`; Market Days' live day answers `opensAt`; a day shut by
  hand has no menu, so no late opening to offer there
- built 2026-12-31 on the branch, every spec green; it waits for the owner's word to land

## Specs

Ordering, in `test`:

1. A timed pause set before the market opens ends that many minutes after the opening time; set during the market, it
   still ends that many minutes from now.
2. A pause until resumed, set before the market opens, records no end. A pin.
3. A pause to the day's end records the market's end time as its end.
4. Resuming before the market opens takes the late opening away. A pin.
5. A checkout on a day held past its opening is refused as paused until the pause ends. A pin.

Api:

6. A pause sent before opening is read back ending at opening plus its minutes; a pause to the day's end is accepted
   and read back ending at the market's end. Wiring only.

Vendor app, page specs:

7. Before the market opens, the menu offers the late opening; not once the market trades, on a day closed by hand, or
   while the account takes no payments.
8. Its sheet opens on opening + 15, steps by 5, stops at opening + 5 and at the market's end.
9. Confirming a time sends a pause of those minutes; confirming the by-hand choice sends a pause until resumed.
10. Before opening, a day with a late opening set says so in its banner and offers to modify it, reopening the sheet.
11. The sheet offers to restore the normal time only when a late opening is set; pressing it sends the resumption and
    closes the sheet.
12. Once the market has opened and orders are still held, the banner offers to open them now, sending the resumption.
13. The pause's sheet offers a third choice; confirming it sends a pause to the day's end.
14. A pause that runs to the market's end shows as the end of orders, the resumption still offered.

Vendor app, from the facade to HTTP:

15. A pause to the day's end posts its own request; the fake facade and the store hold to the same contract.

Storefront:

16. A pause ending at the market's end is told from a shorter one: the status line says orders are over, a shorter
    pause still says until when.
17. The basket's note follows, the order button still disabled.
18. Before opening, a late opening changes nothing on the storefront. A pin.

At the end:

19. A refactor sweep; the plan's rows *2, rush* and *2, when* amended; this file and the item deleted.

Wordings are checked by hand against the mock-ups, never asserted by a spec.
