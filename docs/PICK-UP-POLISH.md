# Pick up: Polish, the admin and vendor apps' tests and refactors

A handover note between agent sessions, written late on 2 December 2026. It goes stale as soon as work moves on:
replace it at the next handover rather than appending to it. `docs/PICK-UP.md` is the other workstream's note
(ordering and the storefront's basket, in the customer app): leave it to that session.

## The prompt

Give a new session this, and nothing else:

```
Read docs/PICK-UP-POLISH.md in full, then everything it tells you to read, and continue Market Miam's Polish work
with me test-first, one red-green-refactor cycle at a time, from where the note leaves off. Start by telling me in a
few lines where things stand and putting the next step's first question to me.
```

## Where the code is

- **On the owner's Mac**, `main` is five commits ahead of `origin/main`, all committed, none pushed: the selling
  record's pin and its backlog note, the owner's rule that the backlog says only what is left, `mutate.py --warm`,
  and this note.
- A session in a cloud container sees none of this until the owner pushes: ask before starting.
- **Commits**: on the Mac, straight to `main`, unpushed until the owner says (decided 2 December). In a cloud
  container, a fresh `claude/<what-it-does>` branch from `origin/main` per piece, as its stop hook wants every commit
  pushed. Either way another Claude session pushes ordering and customer-app work to `main`: fetch and rebase onto
  `origin/main` before every push.

## Read first, in this order

1. `CLAUDE.md`, all of *Working with the owner in agent sessions*. Two changes on 2 December: a frontend facade's
   fake is filled by the page spec and records the commands the page sends, following the reducers under a contract
   only where a page spec needs it to change what it holds; and `NEXT_BEHAVIOURS.md` says only what is left, so
   delete a line when it lands, never record it as done.
2. `NEXT_BEHAVIOURS.md`: *Polish* and *Deferred*.
3. ADRs 0006 (fakes at boundaries), 0061 (the two test levels: a page against fake facades, a feature from facade to
   `HttpTestingController`) and 0062 (page objects).
4. `docs/archive/OO-SMELL-AUDIT.md` (#11 is the one item open) and `docs/archive/VENDOR-FRONTEND-TEST-AUDIT.md`.
5. `tools/storefront-checks/mutate.py` and its README.

## Where things stand

- **The OO audit** is closed but for #11, a phone number that checks nothing, which waits until something calls for
  it.
- **The admin app's four facade fakes work** and are held to the store by `operator.contract.ts`, 21 cases. They
  stay. **The vendor app's facade fakes will not get contracts**: the page spec (state in, commands out) and the
  feature spec (command to state, down to HTTP) already meet at the facade.
- **Measuring the vendor features**, by breaking their code and seeing which specs notice. Expect gaps in every
  feature: most of the vendor app was built between July and October, often in large commits written from a plan's
  test list, before CLAUDE.md's red-first rule arrived on 22 November.
  - **Onboarding, done**: a retry forgets the error at once, pinned; two rules no spec could motivate, deleted.
  - **Selling record, done**: 38 breaks, one gap. After a failed load the next load asks again, pinned in
    `selling-record.spec.ts`. Two specs that every break also tripped a neighbour on stay, with the owner: *asks for
    the whole set when asked to load* is the one that states the request, the others checking GET only in passing;
    *reads only what this market said* is the one that states decision 2 where the vendor sees it. Left unpinned: the
    pile tones (styling), the `@if` around the pile line (its layout motivates it), the effect's `switchMap` (nothing
    loads twice in flight).
  - **The removal rule narrowed** with the owner: a spec is a removal candidate only where another states the same
    rule, not where others merely imply it.
  - **Market prices, measured, nothing acted on**: 61 breaks, 14 survivors, sorted below and put to the owner. No
    spec is a removal candidate. The catalogue's `pricing.ts` market methods (`marketRows`, `marketPriceFrom`,
    `quoteAt`) were measured with it, as only market prices uses them.
- **`mutate.py --warm`** keeps one `nx run <project>:test:watch` process and lets each break rerun only the specs
  whose build output it changes, following shared modules out to every spec that uses them. Checked against the
  cold run on all 37 selling-record breaks: identical. About 2.6 seconds a break against 20 cold, plus some 20 for
  the first full run. A break that changes no build output (whitespace, a comment, a no-op), or does not compile,
  reports `no run` after 60 seconds.
- **A failing spec no longer fails the next file**: every vendor and admin spec verifies open requests in
  `onTestFinished`. The customer app's two are left to the basket session.

## Next, in order

1. **Market prices: the owner's answers, one question at a time.** The first, put and unanswered: item 1's pin, under
   the selling record's name. Paths under `apps/vendor-frontend/src/app/`; each break restores after showing red.
   - *Real rules, no pin*
     1. **After a failed load, the next load asks again.** Pin *asks again on the next load after a failed one* in
        `market-prices/market-prices.spec.ts` after *stays empty when the request fails*. Red by R6, the failure
        reducer in `market-prices.state.ts` adding `fresh: true`, and by E2, `market-prices.effects.ts`'s load
        `catchError` answering `LoadMarketPricesSuccess({ markets: [] })`.
     2. **The editor loads its three feeds.** Without it, a reload on the screen says *Ce marché n'est plus
        programmé* for good. Pin *loads every feed it needs* in `market-prices/price-editor.spec.ts`, as
        `market-days/menu-editor.spec.ts` has. Red by dropping each `load()` from `PriceEditor`'s constructor.
     3. **A flat dish gets no heading**: its name is already its field's label. Pin in the page spec; red by
        `@if (dish.rows.length > 1)` becoming `@if (true)`.
     4. **The save button's `[disabled]` is unpinned**, while the guard in `save()` is pinned, because the page
        object's `fireEvent.click` fires on a disabled button in jsdom. In a browser `[disabled]` is what stops the
        click. Two mechanisms for one rule: the owner chooses between pinning `[disabled]`, keeping one of the two,
        or leaving it.
   - *Rules no spec could motivate*
     5. **An all-blank variant dish is left out of the list** (`catalogue/pricing.ts`,
        `priced.length ? … : undefined`). Market Days' `MarketPrices` drops such a dish anyway, so deleting the
        check changes nothing end to end. A candidate to delete.
     6. **The save's `catchError`**: nothing reduces `SetMarketPricesFailure`, so a failed save shows the vendor
        nothing. It belongs with the error-banners line, beside `AddItemFailure` and `ReviseItemFailure`, rather
        than deleted.
     7. **A save marks the set fresh**, which matters only after a failed load: see 11.
   - *Leave alone*
     8. The `switchMap` in both effects.
     9. The rows' tints, `[class.bg-brand-soft]` and `[class.border-brand]`.
     10. `priceListOf`'s `if (price !== undefined)`, which the compiler needs.
   - *A product finding*
     11. **After a failed load the editor shows every field blank**, which reads as selling at the carte price.
         Saving from there overwrites prices the vendor never saw, exactly what the loading gate exists to
         prevent; a failed save then says nothing (6).
2. **The remaining features**, one at a time, each sorted list brought to the owner before acting: market schedule,
   legal identity, storefront, market day, catalogue, notifications.
   - Write the breaks: each reducer rule, each selector, each effect, each store-facade command, each HTTP call,
     each page binding.
   - Run them warm: `python3 tools/storefront-checks/mutate.py 'apps/vendor-frontend/src/**/*.spec.ts'
     <mutations-file> vendor-frontend --warm`. The file is a Python list of
     `(name, path from the repo root, old text, new text)`, each old text found once. Keep it in the session's
     scratchpad.
   - List the tests no break failed, and add breaks for the rules they guard before sorting.
   - Sort what survives: a real rule gets a pin in the feature spec, or in the page spec where the rule is a command
     the page sends, shown red by its break; a rule no spec could motivate goes to the owner to delete; a spec is a
     removal candidate only where another states its rule.
3. **The rest of Polish**, from the backlog: the error banners; the frontend test-audit findings, checked against
   today's code first, since the measuring overlaps them; the event model's stage order, which needs the owner's
   eye; the variant follow-ups, closer to features.

## Open with the owner

- **Market prices' sorted list**, above.
- **The vendor facade fakes' name.** They record the commands they receive, and CLAUDE.md names a recording double
  `Spy…`. Keep `Fake…` as ADR 0061's facade fakes, rename them, or split each into a stub and a spy. The admin app's
  `FakeOperatorApi` raises the same question: it answers only the requests it is told to and fails when one was not
  sent, which is closer to a mock than a fake.
- **Remote branches**, which a cloud container cannot delete:
  - fully on `main`: `admin-account-list`, `admin-walking-skeleton`, `brevo-in-vendor-privacy-policy`,
    `claude/adapters-implement-ports`, `claude/adoring-heisenberg-0b89ev`, `claude/adoring-keller-5o7hhq`,
    `claude/codebase-roadmap-review-0kso2w`, `claude/guarded-current-vendor`, `claude/guarded-operator-routes`,
    `claude/loving-brahmagupta-o9llds`, `claude/market-schedule`, `claude/modest-allen-ic2820`,
    `claude/oo-audit-remaining`, `claude/operator-refusals-by-filter`, `claude/paris-time`,
    `claude/subscriptions-on-outcomes`, `claude/typed-duplicate-checkpoint`, `claude/typed-rebuild-refusals`,
    `claude/working-admin-fakes`, `claude/working-onboarding-fake`, `erase-vendors`, `retire-admin-api`,
    `subdomains`;
  - their work on `main` under rebased commits: `claude/opening-hours`, `claude/opening-hours-rebased`;
  - not checked: `claude/close-f1`, `claude/design-cleanup`, `claude/fakes-learn-outages`,
    `claude/optimistic-babbage-1ri4c2`, `invite-vendors`; the other session's active branch is
    `claude/serene-noether-3fx601`;
  - 44 more that predate `main`'s history, which starts on 31 October 2026 in one root commit. The vendor app's
    history before that, onboarding's July commits included, lives only on them.
- **Optional:** delete the `TZ` variable from the api service in Render's dashboard, if Render kept it (ADR 0072).
- **Cloudinary:** in the Console, Settings › Security, tick *Fetched URL* under the restricted image types (and
  *Fetch* under the video types, if listed). No app delivers through fetch. A fetch URL on the production cloud,
  `https://res.cloudinary.com/du7bhdijj/image/fetch/<a public image's URL>`, should then fail. Leave *Strict
  transformations* off: the storefront asks for its sizes on the fly.
- **Older:** the Stripe support message (Q5, Q14), the restricted sandbox key, and the lawyer's and accountant's
  briefs.

## Working practice

- Show each red with its failing output and wait for the owner, unless asked for several cycles. A red fails only
  its new test, on its assertion; a red that cannot compile needs a preparation commit touching only fakes and spec
  setup. A pin on existing code is shown red by breaking that code, then restored. Failing specs are never pushed.
- Grill decisions in chat, one question at a time, with options, costs and a recommendation; never the question
  dialog. Offer alternatives for every name. A refactor that is not obvious goes to the owner first. When the owner
  challenges a recommendation, re-examine it, and say plainly when it was wrong.
- Commit only on the owner's yes, staging your own files by name: the owner edits docs in the same tree.
- No comments in new code: reasons go in commit messages. Angular lint forbids constructor injection on an
  `@Injectable`, so fakes built with `new` drop the decorator. A contract file beside an app's sources imports
  `describe`, `it` and `expect` from `vitest`, as the app's tsconfig compiles every non-spec file.
- A spec that verifies open requests registers `onTestFinished(() => httpCtrl.verify())` where it builds the
  controller.
- Running suites:
  - use cases: `cd test && npx vitest run src/<path>`;
  - api: `npx nx test api --skip-nx-cache -- src/app/<path>`;
  - Angular apps: `npx nx test vendor-frontend --skip-nx-cache --coverage=false`, filtered with
    `--include='apps/vendor-frontend/src/app/<dir>/**/*.spec.ts'`, `--reporters=verbose` to list each test.

## Landing

- Rebase onto `origin/main`.
- Run `npx nx affected -t lint typecheck test build --base=origin/main --head=HEAD --skip-nx-cache`.
- When server projects are affected, also the container specs and `npx nx scenario api`, set up as CLAUDE.md says for
  the Mac (Docker through OrbStack) or a cloud container (the throwaway Postgres); when use-case or api specs change,
  `npm run event:model`, compared with `main`'s.
- Check `package-lock.json` is unchanged.
- Push to `main`, fast-forward only, and only when the owner says so: from a cloud container with
  `git -c push.negotiate=false push origin HEAD:main`. A push to `main` that passes CI deploys.
- Watch CI with `gh api repos/willehpeh/market-miam/commits/<sha>/check-runs`.

## Environment

- **A cloud container**: `npm install` rewrites `package-lock.json`: restore it with `git checkout package-lock.json`
  and never commit it. The throwaway Postgres on port 5433 dies between runs: `pg_isready -h localhost -p 5433 || su
  postgres -s /bin/bash -c "/usr/lib/postgresql/16/bin/pg_ctl -D ~/lifecycle/data -o '-p 5433 -c
  listen_addresses=localhost' -l ~/lifecycle/server.log start -w"`; a burst of `ECONNREFUSED 5433` means exactly
  that. Force pushes and remote branch deletions are refused, and a stop hook asks for every commit to be pushed to
  the branch: after a rebase, push under a new branch name and leave the old one for the owner. Only `gh api` REST
  works.
- **The Mac**: `nx test api` flakes there (CLAUDE.md); the vendor app's suite does not.
