# Pick up: the storefront's basket

Handover note, written 5 December 2026 once the basket page said in words a *Commander* that failed, was refused, or found a dish sold out or off the menu, the day's end, the basket kept in the tab, and the cap. Replace it at the next handover.
`docs/PICK-UP-POLISH.md` is the other workstream's: leave it alone.

## The prompt

Give a new session this, and nothing else:

```
Read docs/PICK-UP.md in full, then everything it tells you to read, and continue building Market Miam's
ordering with me test-first, one red-green-refactor cycle at a time, from where the note leaves off. Start by
telling me in a few lines where things stand and putting the next step's first question to me.
```

## Read first

1. `CLAUDE.md`, all of *Working with the owner*. Be brief.
2. `NEXT_BEHAVIOURS.md`: *Where we stand*, and item 1 of *Ordering*, which holds every product decision.
3. `docs/ORDERING-PLAN.md`: Rules, Flow, *Calls with no login*.
4. ADRs 0054 (amended 4 December), 0061, 0062, 0071 (amended 3–4 December), and `CONTRIBUTING.md`'s frontend bullets: NgRx behind
   facades, and side effects through the store, never a signal `effect()`.
5. `docs/design/storefront-basket-wireframes.html` and its PNGs; `docs/CGV-CLIENTS.md`.
6. `tools/storefront-checks/README.md`.

## Where things stand

Everything is on `main`. The storefront's part is hidden in production: Ordering answers 404 until it joins
`AppModule` (backlog item 6), which the storefront reads as taking no orders.

- **Layout, head, basket, basket page, stepper**: as the code and its specs hold them (`storefront/layout`,
  `storefront-head.effects.ts`, `storefront/basket`, `core/quantity-stepper.ts`). The store and its fake share
  `basket.contract.ts`; a line is its dish and format (`sameLine`), priced by the dish's `price`.
- **A dish's price** (`items/dish-price.ts`): `FlatPrice`, `PricePerVariant` or `HiddenPrice`, chosen once in the
  view model, answering `label()` and `priced(name, line)`.
- **Dish sheet**: sold out; a line in the basket (the chosen format's), edited in place, *Dans votre panier · total*;
  or a draft with *Ajouter*. Formats are radios (`FormatChoice`, none chosen at each opening), each saying *N dans
  votre panier* (`FormatSummary`). *Ajouter* and the bin send once the sheet has slid away (`BottomSheet.closed`).
- ***Commander*** (basket page, lazily loaded): the CGV box a signal form, described by the line saying there is no
  right of withdrawal; `OrderingFacade.checkOut()`, whose effect posts the lines, the featured market's `marketId`
  and the SHA-256 of the CGV (Web Crypto), then `CheckoutOpened` sends the browser to Stripe's `url` through
  `BrowserLocation`. The storefront takes orders only from a vendor it can write terms for: a legal identity with a
  médiateur.
- **When *Commander* fails** (`ordering.actions.ts`, `CheckoutFailed`): a lost connection says *La commande n'a pas pu
  être envoyée* (`OrderingFacade.unsent`); a 409 holds its reason (`refused`) and fetches the storefront again, and
  the page says the vendor can't take the order for now, unless a dish sold out, which the basket says. A new
  *Commander* clears both.
- **The day's end**: once a loaded storefront shows no live market, the basket empties (`emptyOnceTheMarketIsOver$`)
  and, if it held something, the storefront and the basket page say so (`BasketEmptied`, `BasketFacade.emptied`).
- **The basket kept in the tab** (`KeptBasket`, `SessionKeptBasket`): saved on every change, and the store's initial
  state on load, so a reload or a return from Stripe keeps it. The server keeps nothing. Specs use `FakeKeptBasket`.
- Alerts are `<app-alert>` (`core/alert.ts`); specs find them by role.
- **The cap** (`basket/order-cap.ts`, `basket/cap-warning.ts`): once *Ajouter* or a *+* would pass 119,99 €, a muted
  warning describes the control; pressed anyway, it changes nothing and the warning becomes an alert, until the
  basket crosses the cap again. The stepper learns `canIncrease`, `increaseRefused` and `increaseDescribedBy`.
- **The basket follows the menu** (`basket.ts`, `basket.state.ts`): each line its own row (`BasketLineRow`), price
  above, controls below. A sold-out dish's line shows *Épuisé* and *Retirer*, its price struck and out of the
  total; the page says so and checks nothing out. A line the refreshed menu no longer offers is taken out, and the
  page says so (`BasketFacade.withdrawn`) until the basket changes or *Commander* is pressed. The storefront already
  refreshes every minute while the market is live (`refreshWhileLive$`).
- **The customers' CGV** (`docs/CGV-CLIENTS.md`, approved 4 December, unread by a lawyer, the guarantees' box of
  art. D211-2 pasted from Légifrance): `cgv/terms-of-sale.ts` writes them for a vendor, as blocks the page at
  `/conditions-generales-de-vente` draws and as the text *Commander* hashes. `cgv/chez-marie-cgv.ts` is the text
  filled in for the specs' Chez Marie: any wording change breaks two specs, on purpose.
- **A médiateur is required** of every vendor's legal identity (ADR 0054, amended 4 December): `MissingMediatorError`
  in the domain, the field required in the vendor app's form, its L616-1 tick gone.

## Next, in order

1. A basket holding only sold-out lines counts 0, so its button hides and the basket page is reached only by adding
   another dish: decide whether the button should show for it.
2. Before deploying the médiateur rule: check no vendor's legal identity was recorded without one.
3. Then NEXT_BEHAVIOURS item 2 onwards: slice 1's storefront side is otherwise built.
4. The explicit `OnPush` swept from all three apps (NEXT_BEHAVIOURS, *Next*).

## Open

- The lawyer: A1 now points at `docs/CGV-CLIENTS.md`; its *Left to the lawyer* list (the L221-14 button, the
  guarantees for food, Market Miam's liability, the privacy section) is theirs.
- K7 (VAT rates) is in the accountant's brief; meanwhile one rate per vendor, changeable per dish (item 4).
- The wireframes still draw a basket line on one row, and the sold-out line in the total (frame 8).
- A 500 from *Check out* reads as a lost connection.
- *Boutique introuvable* answers HTTP 200.
- Still from 1–2 December: `Euros` validating its cents (ADR 0007); the basket link above the iPhone safe area;
  the stepper's IDs from a module counter; links keeping the address's query.
- From before: a hold recorded after midnight (board vs item 4); the Ordering read and rate limits; 6- vs 4-digit
  codes; CORS for `*.localhost:4200`; the Render probe service to delete.

## Practice

- Specs assert a message by its role (`getByRole('alert')`), never its wording: i18n would break them; copy is
  checked by hand.
- Show each red with its output and wait, unless asked for several cycles. One question at a time, with a
  recommendation. Expect "is this worth it?" of every test.
- Show a spec bites with `tools/storefront-checks/mutate.py`; pin existing code red by breaking it.
- Markup changes: screenshots before and after (`shots.mjs`, `shotdiff.py`), measured where alignment matters.
  Before landing: `node tools/storefront-checks/ssr-check.mjs --build --browser`.
- One spec: `npx nx test customer-frontend --include=apps/customer-frontend/src/app/<path>.spec.ts --skip-nx-cache
  --output-style=static` (Nx 24 shows a task's output only so); in `test`: `npx nx test test --output-style=static
  -- <path>`. A red needs no preparation when it names nothing missing; a refusal is asserted with its error class.

## Landing

Linear history: in a worktree on `origin/main`, cherry-pick the branch's commits since its last merge of `main`;
merge `origin/main` into the branch and check the trees match; run `npx nx affected -t lint typecheck test build
--base=origin/main --head=HEAD` (and `test:container`, `nx scenario api` when affected) and the storefront check;
push to `main` only if it has not moved; merge `main` back into the branch.

## Environment

- Cloud session: Node 24 and `npm ci` as CLAUDE.md says; the storefront checks need
  `CHROMIUM_PATH=/opt/pw-browsers/chromium` since the upgrade's Playwright. Push with `git -c push.negotiate=false`.
  The Polish session pushes to `main` too: fetch before each landing.
- Throwaway Postgres for container specs: see CLAUDE.md; check `pg_isready -h localhost -p 5433` first.
- Stripe pages can't be paid from a cloud session: create by API, the owner pays.
