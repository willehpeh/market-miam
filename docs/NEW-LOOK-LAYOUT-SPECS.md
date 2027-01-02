# New look: layout, screen by screen

Temporary: deleted when the item lands. The second step of the new look; its tokens and fonts landed on
2027-01-01 (ADR 0023's amendment of that day). Mock-ups, drawn on older wireframes, and screenshots of the real pages:
[canvas](https://claude.ai/artifact/13986yoAfYewj8Yztvb4hi).

## The rule, and where it came from

In the vendor app **green is a screen's next action and nothing else**; yellow waits, red stops, every accent is ink,
on a slightly cold grey (`#f1f3f5`). The customer app stays terracotta and is not bound by it.

The first stand palette made the brand green. Every accent turned green with the buttons, three frames and a heading
were then moved to the same green, and on the owner's phone nothing could be made out. It landed, and was corrected
the same day: a palette names an `action` colour, the filled button's, apart from its `brand`, the accents'. Renders
had not shown the fault; the phone did. **A change of colour is seen on the owner's phone before the next one is
built on it.**

## How a screen is grilled

One screen at a time, one question at a time, in chat: options, their costs, a recommendation. For each screen:

1. Render it as it is live, from its real markup. Say what holds up and what looks wrong before proposing anything.
2. For each candidate change, a picture of the options side by side, live first, and one question.
3. Once its questions are answered, list its slices and how each is checked, and wait for the owner's agreement.
4. Build the slices; show each as before and after; land when the owner says so.

No second layout is kept behind a theme: a change replaces what was there. A claim made to support a recommendation
is checked or marked as recalled: "capitals are slower to read" was overstated, and the owner asked.

**The rest of the vendor app, then the storefront, are grilled in the same way**, each screen rendered as it is live
before anything is proposed. Neither has been looked at since the accents turned ink (vendor app) or the heading font
and radii changed (both).

- Vendor app, left to grill: the legal identity's form; the two Stripe
  screens; the QR code's screen; the VAT rates' screen; the landing page; on the live screen, the ready card, the
  handed-over orders, and marking a dish as run out from a request.
- Storefront, left to grill: the home page with a menu and its live status; the carte; a dish's sheet; the basket's
  sheet; the order's page in each of its states; *Comment ça marche*; the legal pages; *coming soon*; the footer.

## How the pictures are made

From a cloud session, with no sign-in:

- **Storefront.** Playwright opens `demo.marketmiam.fr` and the stylesheet's request is answered with the branch's
  built one (`dist/apps/customer-frontend/browser/styles-*.css`), the page's inlined styles removed and `media/`
  answered from the same build, so before and after differ by the stylesheet alone.
- **Vendor app.** The app needs a sign-in, so a screen is assembled: the templates' own markup and classes, filled
  with sample orders, inside `<html data-theme="stand">`, styled with the built stylesheet served from
  `dist/apps/vendor-frontend/browser` for its fonts. A proposal is the same markup with the change written in. Say,
  each time, that the picture is assembled and not the signed-in app. `CLAUDE.md`'s throwaway spec is the other way.
- The demo's dishes and photos are real (`api.marketmiam.fr/api/public/storefront/demo`); it has no menu announced
  on most days, so orders and today's menu are sample data, and are said to be.

## The vendor's live screen: decisions (2027-01-01)

Built and live: *Saisir un code* in ink; *Prête* the filled green button; a request's edge yellow; a paid ticket
framed in the action's green, its thick left edge kept (the owner's choice, kept knowing its frame, pill and button
are three greens); ready orders framed the same; the valid code on a white card.

Decided, built and live:

1. **Section headings keep their capitals, in ink**, the size unchanged; *en attente du client* follows the count in
   muted sentence case. Rejected: sentence case at 20 px and weight 800 (competes with the order numbers); sentence
   case at 16 px (its case for itself rested on the overstated claim about capitals).
2. **Order numbers at 28 px, weight 700**, on request and preparation tickets. Rejected: weight 800 at either size,
   indistinguishable from 700 in this face; no heading in the app goes to 800.
3. **A sold-out dish's row: its name on the left, a switch on the right, and it stays in place** when sold out, the
   switch off; the *Épuisés* section goes. The whole row stays the target. Rejected: a photo on each row (the screen
   does not receive photos: an api change, and a vendor knows their dishes by name); a green switch (being on sale is
   a state, not the next action).
4. **The paused banner in yellow, its *Reprendre* in ink.** The pause sheet is unchanged. Rejected: a green
   *Reprendre* on yellow (the loudest pairing, above every *Accepter*).
5. **An ink *Fermer* on the verdicts that must not be handed over** (already handed over, refunded, disputed,
   forfeited). Green is then on the code's screen for a valid code alone. Rejected: a button in the panel's colour
   (a red button reads as destructive).
6. **The keypad's keys filled white, pills, at today's 64 px**, *Effacer* left faint; the design system's `.keypad`,
   which no screen used, becomes this one. Rejected: the design system's keypad as it was (56 px, squarer).
7. **On the tablet, an arriving request's bar in yellow with ink text**, and a yellow edge on the column's request
   rows; the wrapped *€* in those rows fixed.

Decided after the slices went live, from the owner's phone: the way back from *Plats épuisés* is an ink *Commandes*,
the whole button yellow while orders are new (rejected: a back chevron, a yellow badge alone); the vendor app's mark
goes back to terracotta, the green one breaking the rule on every screen (rejected: an ink mark).

Two defaults agreed with the list: a component class for the ink-filled button, `neutral`, beside `quiet`, used by
*Saisir un code*, *Reprendre* and *Fermer* (rejected names: `ink`, `solid`); the tickets take the card's radius in
place of their fixed 16 px.

## Slices

| # | Slice | Checked by |
|---|---|---|
| 1 | Headings in ink, the long one's tail in sentence case, on phone and tablet | pictures |
| 2 | Order numbers at 28 px on request and preparation tickets | pictures |
| 3 | Sold-out dishes as one list in the menu's order, each row a switch | test-first, then pictures |
| 4 | The paused banner in yellow with an ink button | pictures |
| 5 | An ink *Fermer* on the refusal verdicts | pictures |
| 6 | The keypad's keys filled white; the design system's `.keypad` and the showcase in step | pictures |
| 7 | The tablet: the yellow bar, the yellow edge on the column's rows, no wrapped *€* | pictures |

Only slice 3 changes what the screen does. The `neutral` class arrives with the first slice that uses it, and
*Saisir un code* moves to it then; the tickets' radius goes with slice 2.

## The dashboard: decisions (2027-01-01)

Built and live with the decisions, all four in one run:

1. **With a market running today, the next market's button is an ink outline** (the grey one read as disabled on
   the owner's phone); it is green when no market runs today,
   planning then being the next action. Two markets today keep a green button each. Rejected: an ink button (two
   filled buttons on the screen).
2. **Today's new orders are counted on today's card alone.** The count was looked up by market, so the same
   market's next day showed it too.
3. **The shared card takes the tickets' light shadow**, on every screen that sits in it. Rejected: a hairline with
   no shadow (a fourth kind of edge). The shadow's warm tint is left: it is shared with the customer app.
4. *Votre vitrine est prête !* keeps its mark on the word's line, with an ordinary non-breaking space: the narrow
   one has no width in the heading's face.

## Onboarding's welcome: removed (2027-01-02)

The screen only linked to the dashboard, whose setup card does the same job, and its text had fallen behind the
product: nothing on ordering, a promise of ten minutes that was never measured. Every signed-in vendor now lands on
the dashboard. Rejected: rewriting its copy, or keeping it with ink icons. An old link to `/onboarding` meets the
app's handling of an unknown address, which was not checked.

## Four weights of button, no accent colour (2027-01-02)

Asked whether the design lacks an accent colour, the owner settled on none: green filled is the next action, ink
filled must be found, an ink outline is a real alternative, a grey outline is minor or a way out. The table is in the
design system's README. Rejected: a green outline for a lesser action (green would mean two things; the faintest of
the lot on a phone); an accent hue (a fourth hue on the live screen; terracotta too close to the danger red).

## The catalogue: decisions (2027-01-02)

1. **On a dish that has a photo, *Reprendre* is an ink outline** like *Choisir une photo*; a dish without one keeps
   its green *Prendre en photo*, the photo being that screen's first step.
2. **The allergens in rows 44 px tall with 22 px boxes**, ticked in ink. Rejected: pills (harder to scan in order,
   an awkward pill for the sulphites, unselected ones in the grey outline).

The list, the formats and the screen that changes the order were looked at and left as they are.

## The markets: decisions (2027-01-02)

1. **The frequency choice goes from the market's form** until other cadences exist: it offered *Chaque semaine*,
   always chosen, and *Une seule fois*, always disabled. Nothing replaces it: the days say enough. Rejected:
   keeping the control, restyled as the dish form's; a line under the days saying the market comes back weekly.

The list was looked at and left as it is. The time rows ran past the card in an English browser; on a French phone
they were not checked.

## A market day: decisions (2027-01-02)

1. ***Rouvrir le stand* is an ink outline**, on the closed day and on the dashboard's card: a grey outline alone
   read as disabled. Rejected: ink filled (heavy under the red notice), green (reopening is not the next action of
   a vendor who closed on purpose).

The menu editor and the bilan were looked at and left as they are.

## The price editor: decisions (2027-01-02)

1. **Every dish is named in the heading's style**, with formats or without; the capitals label is for a format
   alone. Rejected: leaving a one-price dish named by its field's label.
2. **A dish priced for the market loses its tint** and keeps its *Tarif marché* tag: the tint was the old palette's
   pale terracotta, a cold grey box in this one. Rejected: a yellow tint (a saved price waits for nothing).

An empty field does not say that blank means the carte's price; the carte's price beside it was judged enough.

## The storefront's form (2027-01-02)

No new decision. *Changer la photo* is an ink outline once the storefront has a photo, as *Reprendre* is on a dish;
the description's box is a line taller, its example having been cut off.

## Where the build stands

All seven slices are live since 2027-01-01. The pictures were assembled
from the templates' markup; the yellow banner, the yellow bar and the ink buttons have not been seen on the owner's
phone or tablet. Choices made while building, open to question:

- `neutral` is filled with the ink token, not the brand's, so it stays ink in the terracotta palette too; white on
  ink joined the contrast test.
- A sold-out row is a button with the switch role, on while the dish is on sale; it says how many waiting orders it
  would refuse only while on sale. Focus no longer follows a row, since none moves.
- The tablet's *Prêtes* heading was dark green; it is ink with the others, and *Reste à préparer* too.
- The tablet's request rows keep the total on one line, so a long one wraps after *3 plats ·*.
- The keypad's gap, 12 px, and its erase key as text come from the code screen; the showcase shows them.
- *Remises* keeps its muted heading until the handed-over orders are grilled.

## Found on the way, to decide with its screen

- 15 fixed corner sizes in the two apps (`rounded-2xl` and the like) that ignore the card's radius; the tickets'
  are settled above.
- The ready card's order number, smaller (20 px) than a ticket's, now further from it.
- The pickup code's pairs of digits closer together since the mono left, on the customer's order page.
- Space Mono's files still emitted into both apps' builds, unrequested: `fonts.css` declares them for the admin app
  and the website.
- The old terracotta `#c0562f` still written in the order emails' button (`email-page.ts`) and the printed QR code
  (`branded-qr-code.ts`); the palette's is `#af4e2b`.
- The storefront's menu as a photo grid with price pills and an add button, as the mock-ups drew it: it holds up
  without photos as a single column.
- The near-black sound switch, heavy when on.
- The website keeps the old look: its own item once this one is scoped.
