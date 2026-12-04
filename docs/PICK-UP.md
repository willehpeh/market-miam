# Pick up: the storefront's basket

Handover note, written 4 December 2026 once *Commander* reached Stripe's page and the customers' CGV were drafted. Replace it at the next handover.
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
4. ADRs 0061, 0062, 0071 (0071 amended 3–4 December), and `CONTRIBUTING.md`'s frontend bullets: NgRx behind
   facades, and side effects through the store, never a signal `effect()`.
5. `docs/design/storefront-basket-wireframes.html` and its PNGs.
6. `tools/storefront-checks/README.md`.

## Where things stand

Everything is on `main`. All of it is in `apps/customer-frontend`, hidden in production: Ordering answers 404
until it joins `AppModule` (backlog item 6), which the storefront reads as taking no orders.

- **Layout** (`storefront/layout/storefront-layout.ts`), the parent route: *Bientôt en ligne*, *Boutique
  introuvable*, or the page in the storefront's `<main>`, with the basket link on every page but `/panier`
  (`isActive`). The app asks for the storefront once, as it starts (an initializer in `provideStorefront()`).
  Pages read `StorefrontFacade.published`.
- **Head**: `StorefrontHeadEffects`, one NgRx effect over the store and `NavigationEnd`, sets title, card,
  canonical and `robots`. `/panier` (route data `indexed: false`) and a storefront coming soon are `noindex`.
- **Basket**: `Basket(added, menu)` gives `dishCount()`, `lines()`, `total()`. The facade has `add(line)` and
  `change(line)`, 0 removing it; the same dish added twice makes one line. Store and fake share
  `basket.contract.ts`; the fake copies the reducer (decided 4 December).
- **Basket's page** at `/panier`: lines with name, *l'unité*, a stepper and the line's total; *Total TTC*;
  *TVA non applicable, art. 293 B du CGI.* under the franchise only; empty state with *Voir les plats*;
  `BackToStorefrontHeader` back. The routes spec's round trip keeps the basket both ways.
- **Dish sheet** (`items/item-sheet.ts`), given the basket's `lines`: sold out; a line in the basket (the chosen
  format's, or the plain dish's), its stepper sending `changed`, *Dans votre panier · total* where *Ajouter* stood,
  the bin at 1 removing it; or a draft with *Ajouter*. *Ajouter* and the bin send once the sheet has slid away
  (`BottomSheet`'s `closed`). Frames *2 bis* and *3 bis*.
- **Formats**: radios (`FormatChoice`, `chosen` a `model()`) while orders are taken and the dish isn't sold out,
  none chosen at each opening; each says *N dans votre panier* (`FormatSummary`, also the carte's plain list). A
  basket line carries `variant`, Ordering's word, matched by dish and format (`sameLine`); a dish's `price`
  (`items/dish-price.ts`: `FlatPrice`, `PricePerVariant` or `HiddenPrice`, chosen once in the view model) gives
  its `label()` and `priced(name, line)`, naming a format's line *Pizza · Pepperoni*, for `Basket` and the sheet's
  draft alike.
- **Stepper** (`core/quantity-stepper.ts`): `fewest` (1, or 0 on lines), a bin named *Retirer du panier* at 1
  when it can reach 0, `labelShown`, icons for −, + and the bin. Its queries are `QuantityStepperPageObject`.
- ***Commander*** (basket page, lazily loaded): the CGV box a signal form, *Acceptez les CGV pour commander* until
  ticked; then `OrderingFacade.checkOut()`, whose effect posts the lines and the featured market's `marketId` and
  sends the browser to Stripe's `url` through `BrowserLocation`. The box links to `/conditions-generales-de-vente`,
  a page with only its heading so far. The stub API answers *Check out* with a stand-in payment page.

## Next, in order

1. **The CGV's text**: `docs/CGV-CLIENTS.md`, approved, in one object the page renders and *Commander* hashes
   (SHA-256, Web Crypto) into `acceptedTermsOfSale`; the guarantees' box drawn as a box. Then the withdrawal line
   beside the box, and no orders without a médiateur.
2. The rest of slice 1 (NEXT_BEHAVIOURS item 1): refusals in words, the cap, the poll, the day's end.
3. The explicit `OnPush` swept from all three apps (NEXT_BEHAVIOURS, *Next*).

## Open

- K7 (VAT rates) is in the accountant's brief; meanwhile one rate per vendor, changeable per dish (item 4).
- A line `Basket` can't price (dish off the menu, format withdrawn, no price): `dishCount()` counts it, `lines()`
  leaves it out. *Épuisé* decides.
- *Boutique introuvable* answers HTTP 200.
- Still from 1–2 December: `Euros` validating its cents (ADR 0007); the basket link above the iPhone safe area;
  the stepper's IDs from a module counter; a dish without a price labelled *0,00 €*; links keeping the address's
  query.
- From before: a hold recorded after midnight (board vs item 4); the Ordering read and rate limits; 6- vs 4-digit
  codes; CORS for `*.localhost:4200`; who writes the upgrade's lockfile; the Render probe service to delete.

## Practice

- Show each red with its output and wait, unless asked for several cycles. One question at a time, with a
  recommendation. Expect "is this worth it?" of every test.
- Show a spec bites with `tools/storefront-checks/mutate.py`; pin existing code red by breaking it.
- Markup changes: screenshots before and after (`shots.mjs`, `shotdiff.py`), measured where alignment matters.
  Before landing: `node tools/storefront-checks/ssr-check.mjs --build --browser`.
- One spec: `npx nx test customer-frontend --include=apps/customer-frontend/src/app/<path>.spec.ts --skip-nx-cache`.
  A red naming a missing class needs a preparation commit with an empty skeleton.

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
