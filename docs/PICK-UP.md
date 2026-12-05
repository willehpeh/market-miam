# Pick up: ordering, the vendor's orders as they arrive

Handover note, written 5 December 2026 once the storefront's side of slice 1 was built. Replace it at the next
handover. `docs/PICK-UP-POLISH.md` is the other workstream's (the vendor app's Pricing): leave it alone.

## The prompt

Give a new session this, and nothing else:

```
Read docs/PICK-UP.md in full, then everything it tells you to read, and continue building Market Miam's
ordering with me test-first, one red-green-refactor cycle at a time, from where the note leaves off. Start by
telling me in a few lines where things stand and putting the next step's first question to me.
```

## Read first

1. `CLAUDE.md`, all of *Working with the owner*. Be brief.
2. `NEXT_BEHAVIOURS.md`: *Where we stand*, and items 1 to 3 of *Ordering*: item 1 holds the storefront's decisions,
   items 2 and 3 the next work and its decisions.
3. `docs/ORDERING-PLAN.md`: Rules, Flow (step 2), *Domain / API*, *Calls with no login*, *Live updates*, *Vendor app*.
4. ADRs 0016, 0028, 0030, 0061, 0064, 0066–0069, and `CONTRIBUTING.md`: NgRx behind facades, side effects through
   the store, never a signal `effect()`.
5. `docs/design/vendor-app-wireframes.html` and its PNGs, frames 1 and 2 first; the
   [mock-ups](https://claude.ai/artifact/SU6FzpABFXUKQVdCqEu9Bo).
6. The step-2 code: `packages/ordering` (the order placed from Stripe's webhook, *Check out*) and its use cases under
   `test/src/ordering/`.

## Where things stand

Everything is on `main`. Ordering stays out of `AppModule` (it answers 404 in production) until the Stripe adapter
(item 6), the rate limit (item 5) its gate.

- **Back end**: step 1's payment account, step 2's order placed (`POST /webhooks/stripe/payments`) and *Check out*
  (`POST /public/storefront/:subdomain/checkout`, refusing with 409 and a reason), against the `Payments` fake and
  the in-memory profile.
- **The storefront's side of slice 1 is built** (`apps/customer-frontend/src/app/storefront/`): the dish sheet, the
  basket and its page, *Commander* to Stripe with the CGV's SHA-256, every failure and refusal said in words, the
  basket following the menu (sold out, withdrawn, the day's end), kept in the tab (`KeptBasket`), and the cap of
  119,99 €. The code and its specs hold the details; item 1 holds the decisions.
- **A médiateur is required** of every vendor (ADR 0054, amended 4 December); no legal identity predates the rule.
- Still waiting from item 1: the server checking the CGV's hash, which waits for the lawyer's A1.

## Next, in order

1. **Item 2, the vendor sees today's orders as they arrive**: number, dishes, status, never the code; the list alone,
   as wireframes 1 and 2 draw it. Outside in: a use case in `test/src/ordering/` first, the API spec last (ADR 0064),
   then the vendor app's page. The read model and how the vendor's screen polls it (plan, *Live updates*) are the
   first questions.
2. Item 3, the vendor app's live order list as a *Commandes* tab.
3. The explicit `OnPush` swept from all three apps (NEXT_BEHAVIOURS, *Next*).

## Open

- The lawyer: A1 points at `docs/CGV-CLIENTS.md`; its *Left to the lawyer* list is theirs.
- K7 (VAT rates) is in the accountant's brief; meanwhile one rate per vendor, changeable per dish (item 4).
- The storefront wireframes still draw a basket line on one row, and the sold-out line in the total (frame 8).
- A 500 from *Check out* reads as a lost connection. *Boutique introuvable* answers HTTP 200.
- From 1–2 December: `Euros` validating its cents (ADR 0007); the basket link above the iPhone safe area; the stepper's
  IDs from a module counter; links keeping the address's query.
- From before: a hold recorded after midnight (board vs item 4); the Ordering read and rate limits; 6- vs 4-digit
  codes; CORS for `*.localhost:4200`; the Render probe service to delete.

## Practice

- Show each red with its test code and its failing output, and wait, unless asked for several cycles. One question at
  a time, with a recommendation. Expect "is this worth it?" of every test, and of every test description.
- Specs assert a message by its role (`getByRole('alert')`), never its wording: i18n would break them; copy is checked
  by hand.
- Pin existing code red by breaking it, then restore it. Markup changes: screenshots before and after
  (`tools/storefront-checks/shots.mjs`, `shotdiff.py`); a mock-up can be the real build with the change inserted.
- One spec: `npx nx test <app> --include=<path>.spec.ts --skip-nx-cache --output-style=static` (Nx 24 shows a task's
  output only so); in `test`: `npx nx test test --output-style=static -- <path>`.

## Landing

Linear history: in a worktree on `origin/main`, cherry-pick the branch's commits since its last merge of `main`
(resolve a `NEXT_BEHAVIOURS.md` conflict by keeping each side's own items); merge `origin/main` into the branch and
check the trees match; run `npx nx affected -t lint typecheck test build --base=origin/main --head=HEAD` (and
`test:container`, `nx scenario api` when affected; `node tools/storefront-checks/ssr-check.mjs --build --browser` when
the storefront is); push to `main` only if it has not moved; merge `main` back into the branch.

## Environment

- Cloud session: Node 24 and `npm ci` as CLAUDE.md says; Playwright needs `CHROMIUM_PATH=/opt/pw-browsers/chromium`.
  Push with `git -c push.negotiate=false`. The Polish session pushes to `main` too: fetch before each landing.
- Throwaway Postgres for container specs: see CLAUDE.md; check `pg_isready -h localhost -p 5433` first.
- Stripe pages can't be paid from a cloud session: create by API, the owner pays.
