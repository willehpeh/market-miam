# The storefront's redesign: specs

Temporary: deleted when its last item lands (`NEXT_BEHAVIOURS.md`, *Next*). Four items in this order, decided
2026-12-22, each grilled, built and landed on its own. Left: B, the home as a menu list; D, the order's follow-up; C, the
basket as a sheet, each grilled when its turn comes. A, the dish sheet, landed 2026-12-22 (plan, *Storefront*).

## Item B, the home as a menu list

Grilled 2026-12-22. The complaint: the cover and the market's card filled the first screen, each dish took most of a
screen, and cards sat inside cards.

### Decisions

1. **No quick add: a row opens the sheet.** Held for a trigger: a "+" adding at once, each row then showing its
   allergens, if customers find two taps slow. Rejected for now: the quick add with allergens left to the sheet, a
   customer then paying without having been shown them, the lawyer's question.
2. **A row shows the name, two lines of description, the price and a square photo; a count where the dish is in the
   basket; nothing in the photo's place for a dish without one.** A sold-out dish keeps its row, marked, still
   opening its sheet. Rejected: a placeholder square; text only.
3. **A short cover with the name, then one status block in place of the market's card; the stall's description under
   the menu.** Rejected: the market's card kept; no cover.
4. **The status's first line is short by its wording and scales with its block between 15 and 17 px**
   (`clamp(15px, 4.75cqi, 17px)`), dates with a short month, *Commandes ouvertes · jusqu'à 13h*. Rejected for now: a
   directive measuring the text, a jump on first paint, to add only if a real line still wraps.
5. **The cover has a parallax in CSS** (`animation-timeline: scroll()`), still where unsupported or where motion is
   reduced. Rejected: a scroll listener; `background-attachment: fixed`, broken on iOS.
6. **Each later market is a row that opens in place on its planned dishes** (`<details>`); a cancelled one says so.
7. **Seven states**, the first line then the second: taking orders (*Commandes ouvertes · jusqu'à 13h*, today's
   market and place); paused (*Commandes en pause jusqu'à 12h15*, or without a time); at the market without online
   orders (*Au marché jusqu'à 13h*); opening today (*Aujourd'hui · 8h – 13h*, the market and its place); not started
   on a later day (*Prochain marché · mardi 6 janv.*, then hours, market and town); next market cancelled (*Marché du
   mardi 22 déc. annulé*, then the one after it); none planned (*Pas de marché prévu pour le moment*).
8. **The server says when the next market opens today**, `opensToday`, from the day's `due` phase: the phone still
   trusts only what the server said. Rejected: the date compared with the phone's clock; the date alone.
9. **The carte page takes the same rows**, with no count and no sold-out mark; `ItemCard` goes.
10. **Desktop**: the rows in two columns, the status with the basket button and the later markets in a side column
    that stays in view. Rejected: one centred column; the grid of cards kept.
11. **The basket bar says *Voir le panier*, with its count and total, the page leaving room under its last row.**
12. **Names**: `ItemRow` (`app-item-row`); `StorefrontStatus` (`app-storefront-status`) drawing a
    `StorefrontStatusViewModel` (`tone`: `open`, `paused` or `quiet`; `headline`; `detail`) built once in the view
    model; `MarketRow` (`app-market-row`), `MarketCard` and its featured mode going.

### Specs

Market Days and the api:

B1. The customer storefront says a market opens today when its day is due, not when trading, later or over.
B2. The public storefront's answer carries `opensToday`.

The status, from the view model:

B3. In progress and taking orders: open, until the day's end time, today's market and place.
B4. Paused: paused, with the resumption time when there is one.
B5. In progress without online orders: quiet, at the market until the end time.
B6. Opens today: quiet, today with its hours.
B7. Not started on a later day: quiet, its date with a short month, then hours, market and town.
B8. Next market cancelled: says so with its date; the market after it on the second line.
B9. None planned: says so, with no second line.

The home page:

B10. The next market's dishes show as rows that open the sheet; a count for a dish in the basket, none otherwise.
B11. A sold-out dish keeps its row, marked, and still opens its sheet.
B12. A dish without a photo shows no image and no placeholder.
B13. The status shows above the menu; the description under it.
B14. Each later market is a row that opens in place on its planned dishes; a cancelled one says so.
B15. The basket bar names what it opens, with its count and total.

The carte page:

B16. The carte lists its dishes as the same rows, with no count and no sold-out mark.

By screenshots at 320, 360, 390 and 1280 px: the cover, the status's scaling type, the rows, the later markets, the
room above the bar, the desktop columns. By eye on a phone: the parallax, still under reduced motion.
