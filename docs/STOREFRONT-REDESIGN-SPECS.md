# The storefront's redesign: specs

Temporary: deleted when its last item lands (`NEXT_BEHAVIOURS.md`, *Next*). Four items, decided 2026-12-22, each
grilled, built and landed on its own. Left: C, the basket as a sheet, below. A, the dish sheet,
B, the home as a menu list, and D, the order's follow-up, landed 2026-12-22 (plan, *Storefront*).

## C, the basket as a sheet

Decisions, 2026-12-22:

1. **The basket keeps its address.** `/panier` shows the home with the basket open over it as a sheet (`BasketSheet`);
   closing it leads to the home. Links to `/panier` (a payment abandoned, the CGV's way back) land on the open sheet.
   Rejected: a sheet with no address; a sheet on phones and the page on desktop.
2. **The order button alone is pinned, carrying the total**; the lines, the first name, the withdrawal notice and the
   CGV checkbox scroll above it. The pause note sits in the foot, describing the disabled button. Rejected: the
   checkbox pinned with the button; two steps in the sheet.
3. **An empty basket has no sheet.** `/panier` then leads to the home, as does removing the last line; a basket
   emptied because its market ended is said on the home, in a status the customer can dismiss. Rejected: the sheet
   open on an empty state.
4. **On desktop, the same sheet as a centred dialog, and the basket link in the home's side column**, the bottom bar
   hidden there. Rejected: a docked panel.
5. **The first name is kept for the visit, the CGV tick is not**: the name is held with the basket (`customerName`);
   reopening shows it, the box unticked. Rejected: keeping both; keeping neither.

Specs:

- Route: `/panier` with dishes shows the home and the basket's dialog; closing it (button, Escape, backdrop) leads
  home; with an empty basket it leads home with no dialog; removing the last line closes it; a basket emptied by its
  market's end is said on the home in a dismissible status.
- Contents: the page's specs move to the sheet, roles unchanged. The order button is in the actions group and names
  the total; paused, the note is there too, describing the button; submitting with the CGV unticked focuses the
  checkbox.
- First name: the basket's contract, fake and store, holds a first name given, for the visit; the sheet shows it on
  reopening, the CGV unticked; ordering sends it.
- Desktop: the home's side column holds the link to the basket once it has dishes.

Screenshots at 390 and 1280: two dishes, a sold-out dish, paused, the CGV refusal, the emptied notice on the home.
