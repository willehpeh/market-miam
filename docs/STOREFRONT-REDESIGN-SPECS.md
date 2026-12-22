# The storefront's redesign: specs

Temporary: deleted when its last item lands (`NEXT_BEHAVIOURS.md`, *Next*). Four items in this order, decided
2026-12-22, each grilled, built and landed on its own. Left: D, the order's follow-up, below; C, the basket as a
sheet, grilled when its turn comes. A, the dish sheet, and B, the home as a menu list, landed 2026-12-22 (plan,
*Storefront*).

## D, the order's follow-up

Decisions, 2026-12-22:

1. **The time left is the server's.** An order awaiting its answer is answered with `answerBy` and
   `minutesToAnswer`, rounded up, by the server's clock; the page shows what each poll brings ("Réponse avant
   12h42 · encore 7 min"). No clock in the app, as with `opensToday`. Offline, the count freezes. Rejected: the
   deadline alone; the fixed "10 minutes" sentence; a clock ticking in the page.
2. **Nothing special at zero.** Agreed first as a neutral line with the cancel hidden until the poll; the server
   already answers `expired` from the deadline on, before the sweep records it, and refuses an answer after it, so
   the page never holds an awaiting order with no minutes left. Not built.
3. **Three steps only while the order moves forward** (envoyée, réponse du stand, à retirer): sending, waiting,
   accepted, code, handed over. An ending that broke off shows none. Rejected: a failed step marked on every ending.
4. **Where and until when, under the code, from the loaded storefront's day**, matched by market and date; absent
   when the day is not there. Rejected: Ordering answering them, which Market Days would have to publish to it.
5. **The cancel is a link-like button after the summary**, the two-step confirm unchanged, in place. Rejected: a
   confirm sheet; a cancel with no confirm.
6. **Endings share one outcome block with a tone**: good (handed over), neutral (cancelled by the customer,
   refunded, disputed, not found), sorry (not taken, sold out, ordering closed, not collected); the money sentence
   set apart. Wording unchanged. Reordering from an ending is held (`NEXT_BEHAVIOURS.md`).

Specs:

- Server: an order awaiting its answer is found with its answer-by time and the minutes left, rounded up; the api's
  order endpoint carries both.
- Steps (`OrderSteps`, a list, the current step `aria-current="step"`): sending, the first is current; waiting, the
  second; accepted, none current; code, the third; handed over, none; an ending that broke off, no steps.
- Waiting: the time left is a `timer` described by the card-held line; the cancel comes after the summary.
- Code: described by where and until when, from the storefront's day; alone when the day is not there.
- Endings (`OrderOutcome`): the heading is described by its money line. The tone is looks only, chosen in the page's
  markup: no spec.

Judged on screenshots: the looks of the steps and tones, the desktop layout.
