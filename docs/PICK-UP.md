# Pick up: the storefront's basket

A handover note between agent sessions, written 2 December 2026 at the end of step 5 of the storefront's basket. It
goes stale as soon as work moves on: replace it at the next handover rather than appending to it.

## The prompt

Give a new session this, and nothing else:

```
Read docs/PICK-UP.md in full, then everything it tells you to read, and continue building Market Miam's
ordering with me test-first, one red-green-refactor cycle at a time, from where the note leaves off. Start by
telling me in a few lines where things stand and putting the next step's first question to me.
```

## Where the code is

Everything is on `main`, which this note landed on. Work on a branch of your session's own from `main`, and land
as CLAUDE.md and *Landing* below say. Another Claude session also pushes to `main` (admin and vendor apps, the OO
audit, NEXT_BEHAVIOURS.md, CONTRIBUTING.md and CLAUDE.md): fetch before each push, and keep both sides of any
conflict.

## Read first, in this order

1. `CLAUDE.md`, all of *Working with the owner in agent sessions*. Note the test-double rule: a fake learns
   conditions, and a frontend facade's fake is held to a contract run against the store-backed facade too
   (`apps/admin-frontend/src/app/operator/operator.contract.ts`, and here `basket.contract.ts`).
2. `NEXT_BEHAVIOURS.md`: *Where we stand*, and item 1 of *Ordering, by importance and urgency*, the storefront's
   basket, which carries every decision below with its reasons and dates.
3. `docs/ORDERING-PLAN.md`: Rules (R1–R4), Flow, *Calls with no login*, Open.
4. ADRs 0061, 0062 and 0071 (NgRx behind facades; smart-component specs drive a page object; the storefront
   layers like the other apps), and `CONTRIBUTING.md`'s frontend bullet (an effect's `catchError` stays on the
   api call's own pipe).
5. `docs/design/storefront-basket-wireframes.html`, the third draft, agreed for slice 1, with its PNGs.
6. `tools/storefront-checks/README.md`.

## What the storefront does for ordering now

All in `apps/customer-frontend`, none of it visible in production yet: Ordering answers 404 until it joins
`AppModule` with the Stripe adapter (backlog item 6), which the storefront reads as taking no orders.

- The storefront asks Ordering, once per page view and in the browser only, whether the vendor can take payments;
  it takes orders while that is yes and the featured market is in progress.
- A dish's sheet, while orders are taken, offers a quantity (− and +, − unavailable at 1 but keeping focus) and
  *Ajouter au panier · 26,00 €*, the line's total. A sold-out dish says *Ce plat est épuisé pour aujourd'hui.*
  instead, whether or not orders are taken. A dish sold by format offers no quantity until its format can be
  chosen. An open sheet follows the store: a dish that sells out, or leaves the menu, shows as sold out at the next
  refresh. Each dish opens at 1; a refresh keeps the quantity.
- Adding closes the sheet and puts the line in the basket. The basket keeps each line's dish ID and quantity only,
  priced from the featured market's menu, and empties itself once orders stop.
- The basket link, `[panier] 2 · 26,00 €` (*Panier : 2 plats, 26,00 €* to screen readers, *1 plat* in the
  singular), floats at the foot of the storefront, the carte and the mentions légales while the basket holds a
  dish, keeping room below the footer so the AGPL *Logiciel libre* link stays reachable. It leads to `/panier`,
  which has no route yet.

## How it is built

- `core/`: `BottomSheet` (the dialog, its slide, drag and backdrop, rendering an `ng-template` only while open),
  `QuantityStepper` (dumb, `model()`), `Euros` (`ofCents`, `plus`, `times`, `label`), `PageObject`.
- `storefront/items/`: `ItemSheet` (the dish, its quantity and `PricedLine`; emits `added` with a `BasketLine`),
  `ItemSheetPageObject`, which both pages' page objects return from `openDish()`; `dish-price.ts` (`FlatPrice`,
  `PricePerVariant`, as Market Days has them).
- `storefront/basket/`: `BasketLine` (`{ itemId, quantity }`, Ordering's word), `PricedLine`, `Basket`
  (`dishCount()`, `total(menu)`), `basketFeature` (`AddToBasket`, `EmptyBasket`), `selectBasketTotal`,
  `BasketEffects` (empties once orders stop), `BasketFacade` with `StoreBasketFacade` and `FakeBasketFacade`
  (`basketFor(view)`, `ordersStop()`), `basket.contract.ts` run by `basket.spec.ts` (the store, on the real
  providers with `HttpTestingController`) and `basket-fakes.spec.ts`, and `BasketLink` (dumb, shows itself only
  while the basket holds a dish).
- `featuredMarket(view)` beside the view model is the one place that says which market is featured.
  `storefrontOf(view)` builds the storefront's fake.

## Next, in order

1. **The basket's page at `/panier`**, a new screen: its lines with *13,00 € l'unité* and steppers (at zero a line
   goes), *Votre panier est vide* with *Voir les plats* when opened directly or reloaded, *‹ Chez Marie* back to
   the storefront, no basket link on its own page. Grill its first questions before its first red (its route,
   whether the basket's lines are a new facade signal, how the page object reads lines). "Adding a dish already in
   the basket adds to its line" becomes visible here: add it to the contract then.
2. **A dish already in the basket edited from its sheet**: the sheet opens on the line's quantity, the stepper
   changes the line at each tap, its − a bin at 1 that removes the line and closes the sheet, with no *Ajouter*
   button (decided 30 November). Add a frame to the wireframes first.
3. **A dish sold by format**: its format chosen in the sheet, which brings back its quantity and button.
4. ***Commander*** asking for the CGV box until it is ticked; the placeholder CGV page; then *Commander* sending
   the basket with the CGV text's SHA-256 (Web Crypto) and the featured market's ID, read at that moment, to
   *Check out*, and the customer to Stripe's page.
5. Then the dependency upgrade (NEXT_BEHAVIOURS, *Next*).

## Open with the owner

- A hold recorded after midnight: the board said refused without its email, backlog item 4 says placed without it;
  the plan keeps the board's wording until the owner rules.
- The reason for "no rate limit per IP anywhere else" no longer covers the Ordering read, asked from the browser
  (probably still no limit: a cheap read of a projection).
- Handover codes: 6 digits in the plan, 4 in the vendor app's draft wireframes.
- Local development: the api's CORS allows `http://localhost:4200` but not `http://acme.localhost:4200`, so the
  basket stays hidden locally when opened by subdomain against the real api.
- The upgrade's lockfile: written in a cloud session with Node 24 and npm 11, or on the owner's machine.
- The owner deletes the Render probe service `market-miam-forwarded-header-probe` by hand.
- Raised on 1–2 December, not done: `Euros` validating its cents (ADR 0007), now that `Basket` does arithmetic;
  the basket link's spacing above the safe area on iPhones; − and + muted grey (the design system's `icon-btn`)
  where the wireframe draws them black; the two view-model files importing each other's types; the stepper's IDs
  from a module-level counter; a dish the api sends without a price labelled *0,00 €*; the `@else if` in the sheet
  that mixes a condition with an alias.

## Working practice

- The owner reviews each step: show each red with its failing output and wait, unless asked for several cycles.
  Grill decisions in chat, one question at a time, with options, costs and a recommendation. Names matter: offer
  alternatives. When the owner asks why, answer plainly and change course if the answer shows a better way.
- A ported or new spec is shown to bite by breaking the code once per behaviour and checking that exactly the
  intended test fails: `tools/storefront-checks/mutate.py`. A pin on existing code is shown red the same way.
- Before landing storefront changes: `node tools/storefront-checks/ssr-check.mjs --build --browser`. For markup
  changes, screenshots before and after with `shots.mjs` and `shotdiff.py`. The stub's market is held today, so a
  storefront screenshot taken on another day differs in its date badge.
- Run one storefront spec with
  `npx nx test customer-frontend --include=apps/customer-frontend/src/app/<path>.spec.ts --skip-nx-cache`. The
  Angular test builder compiles every spec first, so a red naming a missing class needs a preparation commit with
  an empty skeleton. Vitest refuses a suite with no tests.
- Page specs drive pages through page objects and assert what the page shows; feature specs run the facade on the
  real store against `HttpTestingController`; a facade's fake and store share a contract.

## Landing

Land as linear history. In a separate worktree on `origin/main`, cherry-pick the branch's own commits since its
last merge of `main`; merge `origin/main` into the branch and check both trees match; run CI's steps on the
affected projects (`npx nx affected -t lint typecheck test build --base=origin/main --head=HEAD`),
`test:container` and `nx scenario api` against the throwaway Postgres, and the storefront check; fetch again and
push the worktree to `main` only if `main` has not moved. Then merge `origin/main` back into the branch at once,
so the next landing does not see the same files added twice.

## Environment

- In a cloud session: `npm install`, then `git checkout package-lock.json` before committing; never commit a
  lockfile written there. Push with `git -c push.negotiate=false`.
- The throwaway Postgres (CLAUDE.md) dies with the shell or the container, and the container restarts now and
  then: check `pg_isready -h localhost -p 5433` before the container specs, and restart it as the `postgres` user
  under `setsid`. The database is `postgres://postgres@localhost:5433/lifecycle_test`.
- On a Mac, the container specs need Docker's socket (CLAUDE.md), and the storefront checks need
  `npx playwright install chromium` once and Pillow for `shotdiff.py`.
- A Stripe-hosted page can't be paid from a cloud session: create it by API and ask the owner to pay it.
- `node tools/event-model/generate.mjs` has three warnings that predate this work.
