# Pick up: Polish, the vendor app's Pricing

A handover note between agent sessions, written on 5 December 2026. Replace it at the next handover rather than
appending to it. `docs/PICK-UP.md` is the other workstream's note (ordering and the storefront's basket): leave it to
that session.

## The prompt

Give a new session this, and nothing else:

```
Read docs/PICK-UP-POLISH.md in full, then everything it tells you to read, and continue Market Miam's Polish work
with me test-first, one red-green-refactor cycle at a time, from where the note leaves off: the vendor app's Pricing.
Start by telling me in a few lines where things stand and putting the next step's first question to me.
```

## Where the code is

- Everything is on `origin/main`, up to `838b2c03` and whatever the basket session has pushed since.
- **Commits**: in a cloud container, on the session's own `claude/…` branch, rebased onto `origin/main` before every
  push; pushed to `main` only when the owner says, with `git -c push.negotiate=false push origin HEAD:main`. If the
  push is rejected, `main` moved: fetch, rebase, check what came in, push again.
- The session branch on GitHub cannot be force-pushed. After a rebase, merge the local branch into it from a scratch
  worktree, keeping the local files, so its stop hook sees nothing unpushed and `main` keeps a straight history.
- Never pipe a `git rebase` into `tail`: the pipe hides a stopped rebase and the chain carries on. Check its exit code.

## Read first, in this order

1. `CLAUDE.md`, all of *Working with the owner in agent sessions*: be brief; one cycle at a time; no `instanceof`,
   `typeof` or type predicates to choose behaviour; an interface its kinds implement, not an abstract class.
2. `CONTRIBUTING.md`'s *How this codebase works*, the frontend conventions last.
3. `NEXT_BEHAVIOURS.md`'s *Polish*: the `Pricing` line says what is wrong with it.
4. ADR 0052, its *Amendment (2026-11-28)*: how Market Days reads a stored price once into its kind.
5. The model to follow: `packages/market-days/src/catalogue/item/` (`dish-price.ts`, `dish-prices.ts`, `pricing.ts`).
6. The code to change: `apps/vendor-frontend/src/app/catalogue/pricing.ts` (202 lines) and its callers, `dish.ts`,
   `add-item.ts`, `catalogue-list.ts`, `market-days/menu-editor.ts`, `market-prices/price-editor.ts`, and
   `catalogue/catalogue.spec.ts`.
7. ADRs 0006, 0061 (the two test levels) and 0062 (page objects).

## Where things stand

- **Done on 4–5 December**, all on `main`:
  - Every vendor form follows the price editor's error design: the submit button is never disabled, a press saves
    nothing incomplete and flags each field it cannot take until that field changes (`core/attempt.ts`).
    `SubmitButton` is gone.
  - Every vendor screen says *… n'a pas pu être chargé* with *Réessayer* when a feed it needs failed, and waits with
    a spinner while it loads (`core/feeds.ts`; the live screen and the bilan through the day's slot, whose `failed`
    is any failure but a 404). The selling record, the unrated days, the dashboard's legal identity and the
    catalogue's prices switch degrade quietly, by decision.
  - The live screen keeps the day it holds through a failed re-ask, and waits for the day it is asked for.
  - CONTRIBUTING's frontend conventions state both designs.
- **Measuring the vendor features** by hand with `tools/storefront-checks/mutate.py` is finished. The admin app and
  the customer storefront were not measured this way.

## Next: the vendor app's Pricing

1. **Size it first**, as the backlog line says: turn on `behaviourNeverChosenByType` from the root
   `eslint.config.mjs` for `vendor-frontend` (`apps/api/eslint.config.mjs` shows how), run `npx nx lint
   vendor-frontend`, and count what it finds and where. Show the owner the count and a proposed order before any
   refactor; whether the rule stays on, and for which folders, is theirs to decide.
2. **Then refactor test-first**, as Market Days was: one kind of price read once, in one place, into an object of
   its own; the callers send it a message rather than ask which kind it is. The specs that hold the behaviour today
   are the page specs of the dish form, the catalogue list, the menu editor and the price editor, and
   `catalogue.spec.ts`; a refactor keeps them green, and a behaviour that changes is a red first.
3. Other Polish items, the owner choosing: the Stryker spike, the frontend test-audit findings, the dish sheet's
   details, the variant follow-ups.

## What the work has taught

- A pin on code that exists is shown red by breaking that code, then restored; check the break before committing.
- `fireEvent.click` on a disabled submit button submits nothing in jsdom, and a field with `required` blocks the
  submit natively: a form under the error design needs `novalidate`.
- Cutting a span of a file by its first and last lines also cuts whatever was added inside it since: twice members
  added between two others went with them. Cut by the member, or check the class after.
- `mutate.py`: `no run` means the break did not compile; stop a run with Ctrl-C (SIGINT), never by killing it.
- **Checking visuals**: a throwaway spec in the screen's folder renders the page object, copies each input's value
  into its attribute, and writes `document.head`'s styles and the body to a file through
  `process.getBuiltinModule('fs')`; Playwright renders that file with `dist/apps/vendor-frontend/browser/styles-*.css`
  (rebuild with `npx nx build vendor-frontend` when new classes appear) at 390 px. Delete the spec after.

## Open with the owner

- **The vendor facade fakes' name.** They record the commands they receive, and CLAUDE.md names a recording double
  `Spy…`. Keep `Fake…` as ADR 0061's facade fakes, rename them, or split each into a stub and a spy. A fake that works, changing what it holds
  after a command as the store does and held to it by a contract, is a fake (CLAUDE.md, 2026-12-06): the question stands for
  the fakes that only record.
- **Two banner wordings the agent chose**, unconfirmed: *Le marché n'a pas été ajouté. Veuillez réessayer.* and *Le
  marché n'a pas été modifié. Veuillez réessayer.* (`markets/market-schedule.effects.ts`).
- **Two specs without page objects** (ADR 0062): `markets/markets-list.spec.ts` and `market-days/bilan/bilan.spec.ts`.
- **Remote branches** a cloud container cannot delete: fully on `main`: `admin-account-list`, `admin-walking-skeleton`,
  `brevo-in-vendor-privacy-policy`, `claude/adapters-implement-ports`, `claude/adoring-heisenberg-0b89ev`,
  `claude/adoring-keller-5o7hhq`, `claude/codebase-roadmap-review-0kso2w`, `claude/guarded-current-vendor`,
  `claude/guarded-operator-routes`, `claude/loving-brahmagupta-o9llds`, `claude/market-schedule`,
  `claude/modest-allen-ic2820`, `claude/oo-audit-remaining`, `claude/operator-refusals-by-filter`, `claude/paris-time`,
  `claude/subscriptions-on-outcomes`, `claude/typed-duplicate-checkpoint`, `claude/typed-rebuild-refusals`,
  `claude/working-admin-fakes`, `claude/working-onboarding-fake`, `erase-vendors`, `retire-admin-api`, `subdomains`;
  on `main` under rebased commits: `claude/opening-hours`, `claude/opening-hours-rebased`; not checked:
  `claude/close-f1`, `claude/design-cleanup`, `claude/fakes-learn-outages`, `claude/optimistic-babbage-1ri4c2`,
  `invite-vendors`, `claude/hopeful-allen-r8rwiv` (this session's, all on `main`); 44 more that predate `main`'s
  history, which starts on 31 October 2026.
- **Optional:** delete the `TZ` variable from the api service in Render's dashboard, if Render kept it (ADR 0072).
- **Cloudinary:** in the Console, Settings › Security, tick *Fetched URL* under the restricted image types.
- **Older:** the Stripe support message (Q5, Q14), the restricted sandbox key, the lawyer's and accountant's briefs.

## Working practice

- Show each red with its test's code and its failing output, and wait, unless the owner asks for several cycles.
- Grill decisions in chat, one question at a time, with a recommendation; never the question dialog. The owner has
  often approved a table of proposals whole: one question, the table, a recommendation.
- Commit only on the owner's yes, staging files by name. No comments in new code.
- Running suites: `npx nx test vendor-frontend --skip-nx-cache --coverage=false --output-style=static`, filtered with
  `--include='apps/vendor-frontend/src/app/<dir>/**/*.spec.ts'`; `npx nx run-many -t lint typecheck test -p
  vendor-frontend --skip-nx-cache --output-style=static` before committing (Nx 24 prints a task's output only with
  `--output-style=static` or `stream`).

## Landing

- Rebase onto `origin/main`; run `npx nx affected -t lint typecheck test build --base=origin/main --head=HEAD
  --skip-nx-cache`; when server projects are affected, the container specs and `npx nx scenario api` as CLAUDE.md
  says.
- Check `package-lock.json` is unchanged, then push to `main` when the owner says. A push that passes CI deploys.
- Watch CI with `gh api repos/willehpeh/market-miam/commits/<sha>/check-runs`, in the background.

## Environment

- A cloud container ships Node 22: install Node 24 and run `npm ci` as CLAUDE.md's *Node in Claude Code web and mobile
  sessions* says, and put `~/node24/bin` first on `PATH` in every shell. Never commit a lockfile npm 10 wrote.
- Force pushes and remote branch deletions are refused. Only `gh api` REST works.
