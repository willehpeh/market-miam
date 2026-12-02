# Pick up: Polish, the admin and vendor apps' tests and refactors

A handover note between agent sessions, written 2 December 2026. It goes stale as soon as work moves on: replace it
at the next handover rather than appending to it. `docs/PICK-UP.md` is the other workstream's note (ordering and the
storefront's basket, in the customer app): leave it to that session.

## The prompt

Give a new session this, and nothing else:

```
Read docs/PICK-UP-POLISH.md in full, then everything it tells you to read, and continue Market Miam's Polish work
with me test-first, one red-green-refactor cycle at a time, from where the note leaves off. Start by telling me in a
few lines where things stand and putting the next step's first question to me.
```

## Where the code is

Everything is on `main`, which this note landed on. Work on a fresh branch from `origin/main` for each piece, named
`claude/<what-it-does>`. Another Claude session pushes ordering and customer-app work to `main`: fetch and rebase onto
`origin/main` before every push.

## Read first, in this order

1. `CLAUDE.md`, all of *Working with the owner in agent sessions*. The test-double rule was narrowed on 2 December:
   a frontend facade's fake is filled by the page spec and records the commands the page sends; only where a page
   spec needs the fake to change what it holds does it follow the reducers, held to them by a contract.
2. `NEXT_BEHAVIOURS.md`: *Polish* and *Deferred*.
3. ADRs 0006 (fakes at boundaries), 0061 (the two test levels: a page against fake facades, a feature from facade to
   `HttpTestingController`) and 0062 (page objects).
4. `docs/archive/OO-SMELL-AUDIT.md` (#11 is the one item open) and `docs/archive/VENDOR-FRONTEND-TEST-AUDIT.md`.

## Where things stand

- **The OO audit** is closed but for #11, a phone number that checks nothing, which waits until something calls for
  it.
- **The admin app's four facade fakes work** and are held to the store by `operator.contract.ts`, 21 cases. They stay.
- **The vendor app's facade fakes will not get contracts.** Decided with the owner on 2 December: a working fake
  copies its feature's reducer and the contract proves the copy agrees, while the page spec (state in, commands out)
  and the feature spec (command to state, down to HTTP) already meet at the facade. The admin app's four small
  features came to some 715 lines of state, fakes and contract; the vendor app's nine reducers are 673 lines on
  their own.
- **Onboarding was measured** by breaking its code ten ways: three reducer rules broke no spec. One was real and is
  pinned (a retry forgets the error at once, in `onboarding/onboarding.spec.ts`); two could not be motivated by any
  spec and were deleted with the owner's agreement (signing in, and the storefront arriving, forgetting the error).
  The launch spec's facade-only cases moved into the feature spec.
- **Why the gaps exist:** most of the vendor app was built between July and October, often in large commits written
  from a plan's test list, before CLAUDE.md's red-first rule arrived on 22 November. Expect gaps in every feature.
- **A failing spec no longer fails the next file.** Every vendor and admin spec verifies open requests in
  `onTestFinished`, which runs after Angular's own reset, rather than in `afterEach`, which a throw cut short. The
  customer app's two (`storefront/ordering/ordering.spec.ts`, `storefront/storefront.spec.ts`) are left to the
  basket session.

## Next, in order

1. **Measure the other vendor features**, one at a time: selling record, market prices, market schedule, legal
   identity, storefront, market day, catalogue, notifications.
   - Write the breaks: each reducer rule, each effect, each store-facade command, each page binding.
   - Run each against the whole vendor suite with the repository's mutation script, about 20 seconds a break:
     `python3 tools/storefront-checks/mutate.py 'apps/vendor-frontend/src/**/*.spec.ts' <mutations-file> vendor-frontend`.
     The mutations file is a Python list of `(name, path from the repo root, old text, new text)`.
   - Sort what no spec notices: a real rule gets a pin in the feature spec, shown red by its break; a rule no spec
     could motivate goes to the owner to delete; a spec that guards nothing another does not is a candidate for
     removal.
   - Bring the sorted list to the owner before acting on it.
2. **The rest of Polish**, from the backlog: the error banners (`AddItemFailure`, `ReviseItemFailure` emitted but
   unreduced); the frontend test-audit findings, checked against today's code first, since the measuring overlaps
   them; the event model's stage order, which needs the owner's eye; the variant follow-ups, closer to features.

## Open with the owner

- **The vendor facade fakes' name.** They record the commands they receive, and CLAUDE.md names a recording double
  `Spy…`. Keep `Fake…` as ADR 0061's facade fakes, rename them, or split each into a stub and a spy. The admin app's
  `FakeOperatorApi` raises the same question: it answers only the requests it is told to and fails when one was not
  sent, which is closer to a mock than a fake.
- **Remote branches**, which this environment cannot delete:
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
  setup. A pin on existing code is shown red by breaking that code, then restored. Failing specs go to a branch only.
- Grill decisions in chat, one question at a time, with options, costs and a recommendation; never the question
  dialog. Offer alternatives for every name. A refactor that is not obvious goes to the owner first. When the owner
  challenges a recommendation, re-examine it, and say plainly when it was wrong.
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
- When server projects are affected, also the container specs
  (`TEST_POSTGRES_URL=postgres://postgres@localhost:5433/container_test npx nx affected -t test:container
  --base=origin/main --head=HEAD --parallel=1`) and `npx nx scenario api` against `scenario_test`; when use-case or
  api specs change, `npm run event:model`, compared with `main`'s.
- Check `package-lock.json` is unchanged.
- Push with `git -c push.negotiate=false push origin HEAD:main`, fast-forward only, and only when the owner says so.
  A push to `main` that passes CI deploys.
- Watch CI with `gh api repos/willehpeh/market-miam/commits/<sha>/check-runs`. Only `gh api` REST works here.

## Environment

- `npm install` rewrites `package-lock.json` in a cloud container: restore it with `git checkout package-lock.json`
  and never commit it.
- The throwaway Postgres on port 5433 dies between runs: `pg_isready -h localhost -p 5433 || su postgres -s
  /bin/bash -c "/usr/lib/postgresql/16/bin/pg_ctl -D ~/lifecycle/data -o '-p 5433 -c listen_addresses=localhost' -l
  ~/lifecycle/server.log start -w"`. A burst of `ECONNREFUSED 5433` means exactly that.
- Force pushes and remote branch deletions are refused here. A stop hook asks for every commit to be pushed to the
  branch: after a rebase, push under a new branch name and leave the old one for the owner.
