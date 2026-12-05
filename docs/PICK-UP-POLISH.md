# Pick up: Polish, the admin and vendor apps' tests and refactors

A handover note between agent sessions, written on 4 December 2026. Replace it at the next handover rather than
appending to it. `docs/PICK-UP.md` is the other workstream's note (ordering and the storefront's basket): leave it to
that session.

## The prompt

Give a new session this, and nothing else:

```
Read docs/PICK-UP-POLISH.md in full, then everything it tells you to read, and continue Market Miam's Polish work
with me test-first, one red-green-refactor cycle at a time, from where the note leaves off. Start by telling me in a
few lines where things stand and putting the next step's first question to me.
```

## Where the code is

- Everything is on `origin/main`, up to `bfaf6d87` and whatever the basket session has pushed since.
- **Commits**: in a cloud container, on the session's own `claude/…` branch, rebased onto `origin/main` before every
  push; pushed to `main` only when the owner says, with `git -c push.negotiate=false push origin HEAD:main`.
- The session branch on GitHub cannot be force-pushed. After a rebase, merge the local branch into it from a scratch
  worktree, keeping the local files, so its stop hook sees nothing unpushed and `main` keeps a straight history.
- Never pipe a `git rebase` into `tail`: the pipe hides a stopped rebase and the chain carries on. Check its exit code.

## Read first, in this order

1. `CLAUDE.md`, all of *Working with the owner in agent sessions*. **Be brief** is its first rule (added 4 December):
   replies say what changed, what failed, the one question.
2. `CONTRIBUTING.md`'s frontend conventions: no signal `effect()` (none is left in the frontends).
3. `NEXT_BEHAVIOURS.md`: *Polish* and *Deferred*.
4. ADRs 0006, 0061 (the two test levels) and 0062 (page objects).
5. `tools/storefront-checks/mutate.py` and its README.

## Where things stand

- **Measuring the vendor features** (break the code, see which specs notice, sort the survivors with the owner):
  every feature is done: onboarding, selling record, market prices, market schedule, legal identity, storefront,
  market day, catalogue and notifications. The admin app and the customer storefront were not measured this way.
- **Done on 3–4 December**, all on `main`:
  - A failed save raises the layout's banner with a wording naming what was lost (*Le menu n'a pas été enregistré.
    Veuillez réessayer.*), from each feature's effect beside its failure action: eleven of them, the catalogue's five,
    market prices, the storefront's details, a day's menu, a bilan, a market's registration and amendment. The two
    market wordings were chosen by the agent, not yet confirmed by the owner.
  - The dashboard shows a card for each of today's markets, then the next market: the cards are the only door into a
    day.
  - The price editor holds its feeds as one `Feeds` (`core/feeds.ts`), which loads them and says when any is loading
    or failed; after a failed load it shows *Les tarifs n'ont pas pu être chargés.* and *Réessayer* in place of its
    form.
  - The price editor flags an unreadable price only when the vendor tries to save, until the field changes;
    *Enregistrer* is never disabled. A field with `aria-invalid="true"` has a danger border in every app
    (`packages/design-system/theme.css`).
  - The frontends hold no signal `effect()`: the admin accounts load on `LoginSuccess`, the live screen's re-ask is an
    NgRx effect on the market day's answer, its focus moves in the tap's handler with `afterNextRender`.

## Next, in order

1. **The rest of Polish**, from the backlog, the owner choosing. The items the measuring raised: the legal identity
   form to the other forms' error design (`core/attempt.ts`), once the basket session's médiateur work on it has
   settled; a failed feed reads as emptiness outside the price editor; the Stryker spike.
2. **Measure another app the same way**, if the owner wants it: the admin app, or the customer storefront. The method:
   - Write the breaks: each reducer rule, effect, facade command, HTTP call, validator and template binding. A Python
     list of `(name, path from the repo root, old text, new text)` in the scratchpad, each old text found once
     (check that before running: a bad break aborts the run).
   - Run warm, in the background: `python3 tools/storefront-checks/mutate.py '<app>/src/**/*.spec.ts' <file> <project>
     --warm`. A few seconds a break, minutes for a break in a file every spec loads.
   - List the tests no break failed and add breaks for them.
   - Sort the survivors for the owner, briefly: real rules to pin, rules no spec can motivate to delete, things to
     leave, removal candidates (a spec whose rule another states). The owner has so far approved each list whole:
     pin, show each pin failing under its break, delete, then commit and push to `main`.
   - Survivors that belong to a form's error design (a disabled submit, a message waiting for a touch, the reasons
     under the button) are left unpinned: the backlog line moving the forms to the price editor's design covers them.

## What the measuring has taught

- `no run` from `mutate.py` means the break did not compile: rewrite it. A `no run` on the baseline means the script
  cannot read the test output: since Nx 24 it asks for `--output-style=stream-without-prefixes`. Stop a run with
  Ctrl-C (SIGINT), never by killing it or with `timeout`: only then does it put the broken file back.
- `fireEvent.click` reaches a disabled button in jsdom, so a test that clicks pins the guard behind the button, not
  the button.
- A field with Angular's `required` is natively invalid, so `toBeInvalid()` passes without `aria-invalid`: assert the
  attribute.
- An effect under `switchMap` cancels a request still in flight: answer each before sending the next.
- A pin's test is written so its break fails it, not only so it passes: check the break before committing.

## Open with the owner

- **The vendor facade fakes' name.** They record the commands they receive, and CLAUDE.md names a recording double
  `Spy…`. Keep `Fake…` as ADR 0061's facade fakes, rename them, or split each into a stub and a spy.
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

- Show each red with its failing output and wait, unless the owner asks for several cycles. A pin on existing code is
  shown red by breaking that code, then restored.
- Grill decisions in chat, one question at a time, with a recommendation; never the question dialog.
- Commit only on the owner's yes, staging files by name. No comments in new code.
- Running suites: `npx nx test vendor-frontend --skip-nx-cache --coverage=false --output-style=static`, filtered with
  `--include='apps/vendor-frontend/src/app/<dir>/**/*.spec.ts'`; `npx nx run-many -t lint typecheck test -p
  vendor-frontend --skip-nx-cache` before committing. Nx 24 prints a task's output only with `--output-style=static`
  (or `stream`).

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
