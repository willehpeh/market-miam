# Pick up: the storefront's basket

A handover note between agent sessions, written 2 December 2026 after the first cycle of the basket's page. It goes
stale as soon as work moves on: replace it at the next handover rather than appending to it.
`docs/PICK-UP-POLISH.md` is the other workstream's note: leave it to that session.

## The prompt

Give a new session this, and nothing else:

```
Read docs/PICK-UP.md in full, then everything it tells you to read, and continue building Market Miam's
ordering with me test-first, one red-green-refactor cycle at a time, from where the note leaves off. Start by
telling me in a few lines where things stand and putting the next step's first question to me.
```

## Where the code is

Everything is on `main`, which this note landed on. The Polish session works in the main checkout, often with
uncommitted changes, and pushes to `main` too: never switch branches there. Work in a worktree of your own, on a
branch of your own from `main`, with the main checkout's `node_modules` linked in:

```sh
git worktree add -b claude/<what-it-does> ../market-monster-basket origin/main
ln -s ../market-monster/node_modules ../market-monster-basket/node_modules
```

Land as CLAUDE.md and *Landing* below say: fetch before each push, and keep both sides of any conflict.

## Read first, in this order

1. `CLAUDE.md`, all of *Working with the owner in agent sessions*. The test-double rule was narrowed on 2 December:
   a facade's fake is filled by the page spec and records the commands the page sends; only where a page spec needs
   the fake to change what it holds, as the basket's does, does it follow the reducers, held to them by a contract
   (`basket.contract.ts`).
2. `NEXT_BEHAVIOURS.md`: *Where we stand*, and item 1 of *Ordering, by importance and urgency*, the storefront's
   basket, which carries every product decision with its reasons and dates.
3. `docs/ORDERING-PLAN.md`: Rules (R1–R4), Flow, *Calls with no login*, Open.
4. ADRs 0061, 0062 and 0071 (NgRx behind facades; smart-component specs drive a page object; the storefront
   layers like the other apps), and `CONTRIBUTING.md`'s frontend bullet (an effect's `catchError` stays on the
   api call's own pipe).
5. `docs/design/storefront-basket-wireframes.html`, the third draft, agreed for slice 1, with its PNGs: 05 and 13
   are the basket's page.
6. `tools/storefront-checks/README.md`.

## What the storefront does for ordering now

All in `apps/customer-frontend`, none of it visible in production yet: Ordering answers 404 until it joins
`AppModule` with the Stripe adapter (backlog item 6), which the storefront reads as taking no orders.

- The storefront asks Ordering, once per page view and in the browser only, whether the vendor can take payments;
  it takes orders while that is yes and the featured market is in progress.
- A dish's sheet, while orders are taken, offers a quantity (− and +, − unavailable at 1 but keeping focus) and
  *Ajouter au panier · 26,00 €*, the line's total. A sold-out dish says *Ce plat est épuisé pour aujourd'hui.*
  instead, whether or not orders are taken. A dish sold by format offers no quantity until its format can be
  chosen. An open sheet follows the store. Each dish opens at 1; a refresh keeps the quantity.
- Adding closes the sheet and puts the line in the basket. The basket keeps each line's dish ID and quantity only,
  priced from the featured market's menu, and empties itself once orders stop.
- The basket link, `[panier] 2 · 26,00 €` (*Panier : 2 plats, 26,00 €* to screen readers), floats at the foot of
  the storefront, the carte and the mentions légales while the basket holds a dish. It leads to `/panier`.
- The basket's page, `BasketPage`, says *Votre panier est vide.* under *Votre panier*, with *Voir les plats* back
  to the storefront, under the carte's header, *‹ Chez Marie*, back to it too. It reads the storefront's view
  only, and has no route: nothing reaches it.
- The app asks for the storefront once, as it starts (an app initializer in `provideStorefront()`), and a layout
  above the pages shows *Bientôt en ligne* or *Boutique introuvable*, or else the page at the address inside the
  storefront's `<main>`: ADR 0071, amended 3 December. The pages read the published storefront only.

## How it is built

- `core/`: `BottomSheet`, `QuantityStepper` (dumb, `model()`), `Euros` (`ofCents`, `plus`, `times`, `label`),
  `PageObject`.
- `storefront/items/`: `ItemSheet` (emits `added` with a `BasketLine`), `ItemSheetPageObject`, `dish-price.ts`.
- `storefront/basket/`: `BasketLine` (`{ itemId, quantity }`), `PricedLine`, `Basket` (`dishCount()`,
  `total(menu)`), `basketFeature` (`AddToBasket`, `EmptyBasket`), `selectBasketTotal`, `BasketEffects`,
  `BasketFacade` with `StoreBasketFacade` and `FakeBasketFacade` (`basketFor(view)`, `ordersStop()`),
  `basket.contract.ts` run by `basket.spec.ts` (the store) and `basket-fakes.spec.ts`, `BasketLink`, and now
  `BasketPage` with `BasketPageObject` (`render({ storefront })`, `heading()`, `storefrontLink(name)`,
  `dishesLink()`) and `basket-page.spec.ts`.
- `storefront/layout/`: `StorefrontLayout`, the parent route's component, with `StorefrontLayoutPageObject` and
  `storefront-layout.spec.ts`. `StorefrontFacade` offers `view` (the layout's) and `published` (the pages').
- `featuredMarket(view)` is the one place that says which market is featured, `publishedStorefront(view)` which
  storefront is published. `storefrontOf(view)` builds the
  storefront's fake, holding its view at once.
- The storefront's feature specs verify open requests in `onTestFinished`, as the other apps' do, so a failing
  spec no longer fails the next file.

## Next, in order

1. **The basket's page at `/panier`.** Decided with the owner on 2 December:
   - **The route**: `{ path: 'panier', component: BasketPage }`, rendered on the server like the other pages (the
     `**` server route). The server holds no basket, so it renders the empty page, which is what a reload or a
     direct visit should say. Revisit the render mode at backlog item 6, when the basket is kept in session storage
     across Stripe's trip and the server's empty page would show before the browser's lines.
   - **The lines**: a new facade signal, `lines: Signal<PricedLine[]>`. `PricedLine` gains the dish's ID and name
     beside its unit price and quantity; `Basket` builds the lines from the menu and `total(menu)` sums them; the
     store gets `selectBasketLines`, the fake a `computed` over the same `Basket`. A line whose dish left the menu
     waits for *Épuisé* and the refusals.
   - **The page object** reads the lines from a `<ul>`, each `<li>` holding a `<div role="group"
     [attr.aria-label]="…">` named by the line (the dish, its format once formats come), so a screen reader hears
     which dish each *Augmenter la quantité* belongs to, with no per-line IDs. It offers `lines()`, `line(name)`,
     `increaseQuantityOf(name)`, `decreaseQuantityOf(name)` and `quantityOf(name)`, each scoped to the group. When
     the basket first needs a stepper, the stepper's queries move into a shared `QuantityStepperPageObject` built on
     a container, used by `ItemSheetPageObject` (on the dialog) and `BasketPageObject` (on each line), its own
     actions unchanged; a refactor under a green bar.
   - **The reds left, in order**:
     1. The refactor: the header with *‹ Chez Marie*, now on three pages (the carte, the mentions légales, the
        basket's), into one shared dumb component, keeping the basket link out of it. The `<main>` wrapper and
        the storefront's status are the layout's since 3 December.
     2. The lines: name, *13,00 € l'unité*, quantity, line total, and *Votre panier est vide.* gone. A preparation
        commit gives the facade and the fake `lines`; after the page's green, the contract's case for the store gets
        its own red. Assert a line's total at quantity 2, where it differs from the unit price.
     3. The round trip, in `app.routes.spec.ts` on the real store: add a dish on the storefront, follow the basket
        link to `/panier` and find the line, follow *‹ Chez Marie* back and find the link's figures unchanged. It
        brings the route, a child of the layout's, and fails if either link loads the page. Its fake api must answer Ordering and serve a
        live market with a priced dish.
     4. The same dish added twice makes one line: the contract only, since merging is the reducer's.
     5. + raises a line and its total; − at 1 removes the line (page). Changing a line, and removing one changed to
        none (contract). To decide then: the commands' names, the stepper's minimum (0 here, 1 in the sheet), and
        the stepper's *quantité* label, which wireframe 05 does not draw on the lines.
     6. *Total TTC*, with *TVA non applicable, art. 293 B du CGI.* under the franchise. The total's arithmetic is
        already in the contract: the page test checks it is shown.
   - **Left out, on purpose**: a test that only finds a page at its address (the routes spec dropped the root's,
     the carte's and the mentions légales' on 2 December); a test that a link is a `routerLink` rather than a plain
     `href`, which pins Angular, not the customer (the round trip covers what it changes); a pin that the basket's
     page shows no basket link, unless the header refactor puts the link in the shared component. The subtitle
     *Marché de Belleville · aujourd'hui · à retirer au stand avec votre code* waits for step 4's copy: it promises
     a code nothing makes yet.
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
  that mixes a condition with an alias; the carte's, the footer's and the mentions légales' links keeping the
  address's query, which no spec pins (a line for Polish).

## Working practice

- The owner reviews each step: show each red with its failing output and wait, unless asked for several cycles.
  Grill decisions in chat, one question at a time, with options, costs and a recommendation. Names matter: offer
  alternatives. When the owner asks why, or whether something is worth it, answer plainly and change course if the
  answer shows a better way: expect "is this test worth it?" of every planned spec, and weigh it before proposing.
- A ported or new spec is shown to bite by breaking the code once per behaviour and checking that exactly the
  intended test fails: `tools/storefront-checks/mutate.py`. A pin on existing code is shown red the same way.
- Before landing storefront changes: `node tools/storefront-checks/ssr-check.mjs --build --browser`. For markup
  changes, screenshots before and after with `shots.mjs` and `shotdiff.py`; until the round trip brings the route,
  a screenshot of `/panier` needs the route added for the shot and never committed. The stub's market is held
  today, so a storefront screenshot taken on another day differs in its date badge.
- Run one storefront spec with
  `npx nx test customer-frontend --include=apps/customer-frontend/src/app/<path>.spec.ts --skip-nx-cache`. The
  Angular test builder compiles every spec first, so a red naming a missing class needs a preparation commit with
  an empty skeleton. Vitest refuses a suite with no tests.
- Page specs drive pages through page objects and assert what the page shows; feature specs run the facade on the
  real store against `HttpTestingController`; the basket's fake and store share a contract.

## Landing

Land as linear history. In a separate worktree on `origin/main`, cherry-pick the branch's own commits since its
last merge of `main`; merge `origin/main` into the branch and check both trees match; run CI's steps on the
affected projects (`npx nx affected -t lint typecheck test build --base=origin/main --head=HEAD`),
`test:container` and `nx scenario api` against the throwaway Postgres when they are affected, and the storefront
check; fetch again and push the worktree to `main` only if `main` has not moved. Then merge `origin/main` back into
the branch at once, so the next landing does not see the same files added twice.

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
