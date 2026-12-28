# CLAUDE.md

Conventions live in [CONTRIBUTING.md](CONTRIBUTING.md), the shape of the monorepo in
[README.md](README.md), and the reasoning behind nearly everything in
[`docs/adr/`](docs/adr/README.md) and the plan documents under [`docs/`](docs). Read those
first — this file is only for things about *running* the repo, and how agent sessions work with its owner, that those
pages get to assume.

## `nx test api` is flaky on local macOS

`npx nx test api` fails intermittently on a Mac, and **the failures move**: a different
spec fails each run, sometimes none at all. A representative three runs on a clean tree:

```
Tests  195 passed (195)
Tests  195 passed (195)
Tests  4 failed | 191 passed (195)   # catalogue-rebuild, market-day-close,
                                     # market-schedule, request-shape
```

**This is not a real failure, and the spec that failed is not broken.** The API specs drive
HTTP through supertest against `app.getHttpServer()`, which binds an ephemeral port; macOS
allocates those in a way that collides under vitest's parallelism. Diagnosed previously —
CI runs the same suite on Linux and is green, and 24 runs in a row on Linux never showed it (F1, closed
2026-11-29).

So: never "fix" an API spec because it failed once, and never conclude a change broke the
API suite from a single red run. Re-run it, and check a recent run on `main` before
believing it. The social suite (`npx nx test test`) is mostly port-free and the more
reliable local signal, but not immune: `test/src/auth/auth.integration.spec.ts` drives
supertest too and flakes the same way. Re-run before believing it.

## Container specs need a Docker socket testcontainers can find

`npx nx run test:test:container` (CI runs it) fails locally with *Could not find a working
container runtime strategy* when Docker runs under OrbStack or Colima: testcontainers ignores
the docker CLI's context. Start the runtime, then point it at the socket:

```sh
DOCKER_HOST=unix://$HOME/.orbstack/run/docker.sock \
TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE=/var/run/docker.sock \
npx nx run test:test:container
```

With no Docker at all, as in a Claude Code web or mobile container, which has the Postgres 16
server installed, run a throwaway cluster as the `postgres` user and hand the harness a database
whose name ends in `_test`. `setsid` keeps the server up once the shell that started it exits, which otherwise stops
it; when `pg_isready -h localhost -p 5433` fails later, run the `pg_ctl` line again, without `initdb`:

```sh
su postgres -s /bin/bash -c "/usr/lib/postgresql/16/bin/initdb -D ~/lifecycle/data -U postgres --auth=trust"
su postgres -s /bin/bash -c "setsid /usr/lib/postgresql/16/bin/pg_ctl -D ~/lifecycle/data \
  -o '-p 5433 -c listen_addresses=localhost' -l ~/lifecycle/server.log start" < /dev/null
psql postgres://postgres@localhost:5433/postgres -c 'CREATE DATABASE lifecycle_test'
TEST_POSTGRES_URL=postgres://postgres@localhost:5433/lifecycle_test npx nx scenario api
```

## Pushing to `main` deploys

`render.yaml` sets `autoDeployTrigger: checksPass` on every service: a push to `main` that
passes CI goes to production. A plan that gates deploys (e.g. `MENTIONS-LEGALES-PLAN.md`
slice 8) gates *pushes*.

Land a branch with a linear history. In a worktree on `origin/main`, cherry-pick the branch's commits since its last
merge of `main`; merge `origin/main` into the branch and check the two trees match. Run `node --test 'tools/**/*.test.mjs'`, CI's first step, which
asks for a description of each new scenario in `tools/test-map/scenario-descriptions.json`, then `npx nx affected -t lint
typecheck test build --base=origin/main --head=HEAD`, with `test:container` and `nx scenario api` when they are
affected, `node tools/storefront-checks/ssr-check.mjs --build --browser` when the storefront is, and the sandbox
contracts (*Stripe's sandbox from a cloud session*) when the payments contract or the Stripe adapter changed: nothing
else runs the `.sandbox.ts` specs, and four stale ones were found that way on 27 December 2026. The tools' test on
scenario descriptions fails while a new scenario file is untracked: commit the file with its description. Push to `main`
only if it has not moved, then merge `main` back into the branch. Other sessions push to `main` too, so fetch first.
A `NEXT_BEHAVIOURS.md` conflict usually means two sessions each edited their own items: keep each side's.

After the push, check that each service whose `buildFilter` paths changed has a deploy of the new commit, in Render's
dashboard or its deploys list. On 26 December 2026 a push of five commits passed CI and deployed nothing: the last
commit touched only `render.yaml`, and Render probably reads the filter against that commit alone (not in its docs,
but a later push that day fits: its last commit touched only `apps/api`, and the services watching just `packages/`
were skipped). So order the commits for the last one to touch the service that matters most, and deploy a skipped
service by hand, once the push itself was approved and CI has passed, the api first. The admin app's filter is its
own folder, without `packages/`, so a change it needs from the api never deploys it by itself.

| Service | Render ID |
|---|---|
| workspace | `tea-d850m6ek1jcs73ao6180` |
| api | `srv-d8s3oscvikkc73976mbg` |
| admin-frontend | `srv-dbjqfkijnfac738pb8kg` |
| vendor-frontend | `srv-d8s3oscvikkc73976me0` |
| customer-frontend | `srv-d8s3oscvikkc73976mb0` |
| website | `srv-d8s3oscvikkc73976mc0` |
| Postgres `event-store` | `dpg-d92ohtlaeets73acgmmg-a` |

## Nx 24 hides a task's output

`npx nx test <project>` prints only a summary unless given `--output-style=static`. One spec:
`npx nx test <app> --include=<path>.spec.ts --skip-nx-cache --output-style=static` in a frontend, the path from the
repository's root (`apps/<app>/src/…`), or it answers *No tests found*; in `test` and
`api`, which run vitest itself and refuse `--include`: `npx nx test api --output-style=static -- <path>`, the path
from the project's folder (`src/…`). One scenario, from `apps/api`: `TEST_POSTGRES_URL=… npx vitest run --config
vitest.scenario.config.mts <path>`. Playwright, the storefront checks included, needs
`CHROMIUM_PATH=/opt/pw-browsers/chromium` in a cloud session.

## A second vendor in an api spec

`bootApiTestApp` signs every token in as `testVendor`, whatever vendor `VendorApi` names. A spec that needs a second
vendor boots with `apiTestModule(...).overrideProvider(TokenVerifier).useValue(new FakeTokenVerifier())`, as
`order-answers.spec.ts` does.

## Node in Claude Code web and mobile sessions

Those containers ship Node 22 and npm 10, where `package.json` asks for Node 24.15+ (`engines`).
npm 10 cannot validate the lockfile npm 11 writes, so its `npm ci` fails with *Missing: chokidar@4.0.3
from lock file*: **this is not lockfile drift**, and npm 10's `npm install` rewrites the lockfile into
its own shape. Install Node 24 with its npm 11 first; `npm ci` and the suites then run as in CI:

```sh
mkdir -p ~/node24 && curl -sSfL https://nodejs.org/dist/v24.23.0/node-v24.23.0-linux-x64.tar.xz \
  | tar xJ -C ~/node24 --strip-components=1
export PATH=~/node24/bin:$PATH
npm ci
```

Only npm 11 writes `package-lock.json`. Before committing one, check its platform binaries
(`grep -cE '"node_modules/[^"]*(darwin|linux|win32)' package-lock.json`) are as many as before, unless the
change explains the difference, and that `npm ci` passes on it.

## A push rejected with *missing necessary objects*

Seen on 22 November 2026 in a Claude Code web session: after a GitHub server error on one push, every later
push sent an empty pack (`Total 0`) and was refused with *missing necessary objects*. The session's git config
sets `push.negotiate`; pushing with it off sent the objects and went through:

```sh
git -c push.negotiate=false push -u origin <branch>
```

## Stripe's sandbox from a cloud session

The proxy adds the sandbox key to requests to `api.stripe.com`, but Node's `fetch` ignores `HTTPS_PROXY`, so its calls
reach Stripe without the key and answer 401. Run the sandbox contracts with the proxy on, any test-shaped key, and the
account onboarded by hand for the `Payments` contract:

```sh
NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt STRIPE_SANDBOX_KEY=sk_test_dummy \
  BREVO_SANDBOX_KEY=proxy-injected STRIPE_SANDBOX_PAYMENTS_ACCOUNT=acct_1UlAwCFqcQZ2UPNd npx nx run api:test:sandbox --skip-nx-cache
```

## Stripe's hosted pages can't be paid from a cloud session

The cloud environment's proxy adds the sandbox secret key to every request to `api.stripe.com`, the browser's
included. A Checkout page filled in from this container is refused at *Pay* with a 402, *Sending credit card numbers
directly to the Stripe API is generally unsafe*: Stripe sees raw card data sent with a secret key. Create the page by
API here, and have the owner pay it in their own browser with `4242 4242 4242 4242`.

## The test map's timings

`tools/test-map/timings.json` holds each test file's last five run times, which the test map averages. Refresh it
only when asked: download the last nightly's logs, for the scenarios' and the sandbox's times, then let the recorder
time every other suite here, the container specs on the throwaway Postgres above. It takes about two minutes; commit
the file it rewrites.

```sh
D=$(mktemp -d) && R=$(gh api "repos/willehpeh/market-miam/actions/workflows/nightly.yml/runs?per_page=1&status=success" \
  --jq '.workflow_runs[0].id') && gh api "repos/willehpeh/market-miam/actions/runs/$R/logs" > $D/logs.zip && unzip -q $D/logs.zip -d $D
TEST_POSTGRES_URL=postgres://postgres@localhost:5433/lifecycle_test \
  node tools/test-map/record-timings.mjs $D/*_scenarios.txt $D/*_stripe-sandbox.txt
```

## Working with the owner in agent sessions

The owner builds test-first with an agent, one step at a time, and reviews each step:

- **Be brief.** Replies: what changed, what failed, the one question. Commit bodies: a few lines. Don't restate
  what the owner has already seen.
- **No first-person pronouns**, for compliance reasons: the agent never writes *I*, *me*, *my*, *we*, *us* or *our*
  in its replies, commit messages or notes, nor *our* in a name or a document: *the platform key*, not *our key*.
- **Red, green, refactor, one cycle at a time.** Show each red, its test's code and its failing output, and wait for
  the owner before going green unless they asked for several cycles at once. Expect "is this worth it?" of every
  test, and the owner to question every test's description: it states the test's purpose in plain words, and the
  test shows its requirement, with two vendors or two customers where the rule is about one among several.
- **A red fails only its new test, on its assertion.** When the test needs scaffolding first, a preparation
  commit under a green bar touches only fakes and spec setup; production code arrives only in a green. A pin on
  code that already exists is shown red by breaking that code, then restoring it. A refusal is asserted with its
  error class, as elsewhere, even before the class exists: a row that passes early is acceptable when we know why,
  and the red says so. A red whose test needs a type that doesn't exist yet to compile, as an abstract facade in an Angular app,
  whose test builder type-checks the whole app, declares it in the spec file itself, with only the members the test
  touches; it moves into production code with the green. No speculative code: nothing a test has not asked for.
- **Check a commit's exit status, not its output.** A single spec's run doesn't typecheck, so run `typecheck` and `lint`
  on the touched projects before each commit; a check piped through `grep` hides a failure. Don't run Prettier. A
  preparation or a red runs its own spec file with them; every suite runs on each green and at the end, the
  independent ones side by side.
- **Specs assert behaviour**, such as recorded events, never which commands were sent. A frontend spec finds a
  message by its role (`getByRole('alert')`, an accessible description), never by its wording, which i18n would
  break; the words are checked by hand.
- **Markup changes are seen.** Screenshot before and after (`tools/storefront-checks/shots.mjs`, `shotdiff.py`); a
  mock-up can be the real build with the change inserted into the page. In the vendor and admin apps, which
  `shots.mjs` does not serve, a throwaway spec in the screen's folder renders its page object, copies each input's value
  into its attribute, and writes `document.head`'s styles and the body to a file through
  `process.getBuiltinModule('fs')`; Playwright renders that file with the app's built `styles-*.css` at 390 px. Delete
  the spec after.
- **Start every behaviour with a use-case test in the `test` project, outside in, wherever possible.** The api
  spec comes last, as the one check that the wiring holds, through its api objects (ADR 0064); it is not the
  outer loop, and behaviour it would imply, such as a controller calling a port, belongs in a use case first.
- **Object design and clear names over helpers**, no comments in new code, and no get or set accessors (ADR 0008,
  enforced by lint). The owner questions names: offer alternatives with a recommendation.
- **Value objects wherever possible**, at ports and command handlers above all: an ID or a domain value taken as a
  string or number becomes its own class, validated in its constructor (an ID refusing an empty value), each refusal
  with its own red; event payloads and fakes' seed shapes stay plain, translated at their edge.
- **A command answers its outcome** when it has more than one legitimate outcome and one of them is recorded, rather
  than throwing after the record (`EnterCode` answers `CodeEntry`).
- **Events are named in the past tense, for what happened** (`OrderRefundedInFull`, not `RefundOrder`). Say
  encrypt/decrypt, never seal, in code, docs and replies. *Hold* is only a domain term, a payment's hold on a card.
- **Test doubles say what they are.** A fake, which works, is `InMemory…` in a package or `Fake…` in an app, and
  may offer read-back methods for what it holds; a stub, which only answers, is `Stub…` named for the type it stands
  in for, as `StubEvents` is. A spy, which records how it was called, is the exception: only where the requirement
  is the calls themselves, composed around a fake and named `Spy…`, as `SpyDataEncryptionKeyStore` pins one key lookup per read.
  A double that should answer otherwise is a condition the fake learns, where the real service has one to name
  (`goUnreachable()`, `refuseTheSignIn()`, `answerLater()`), or else a `Stub…` that implements the port; no double
  extends a fake. A frontend facade's fake is filled by the page spec and records the commands the page sends,
  which are the page's output at its boundary (ADR 0061); the feature spec, from the facade down to
  `HttpTestingController`, covers what each command leads to. Where the fake's behaviour is small enough to hold to the
  store by a contract run against both (`operator.contract.ts`, `basket.contract.ts`), the fake changes what it holds
  after a command, as the store's reducers do, and the page spec asserts what the vendor sees rather than the command
  sent: a working fake copies its reducer, so the contract is what keeps it honest.
- **A processor's handler is safe to repeat.** It runs outside any transaction and again at each deploy overlap
  (ADR 0084): its commands meet aggregates that ignore a repeat, its calls carry idempotency keys, and its spec runs
  `processorContract` with an example of every event type it handles, which a tools' test requires.
- **Polymorphism only when it is clean.** No `instanceof`, or anything equivalent, to choose behaviour: callers send
  a message without knowing which kind of object receives it, and the kind is chosen once, where the object is
  built (lint forbids `instanceof`, `typeof` checks and type predicates in Ordering and Market Days). A refusal
  becomes its HTTP status through a `@Catch` filter, never a check in a guard or controller. The three exceptions left, each where a failure is caught:
  `Outages` tells an outage from any other failure by its class, so a processor waits it out (ADR 0082);
  `Subscriptions` tells a checkpoint conflict from a failed poll by its class, since the conflict must throw to roll
  its transaction back (ADR 0036), the Deferred list saying when that changes; and `ConflictRetries`, beside it in the
  api's `event-sourcing/`, tells a `ConcurrencyError` from a refusal to retry the payment webhook's command (ADR 0067). Prefer composition over inheritance; a contract
  that is not a DI token is an interface, which its kinds implement, and a port that is a token is implemented, not
  extended.
- **Decisions are grilled in chat, one question at a time**, never through the question dialog: options, their
  costs, a recommendation. Check Stripe facts against Stripe's docs or the sandbox and say when something is
  unverified. The sandbox key is a network secret for `api.stripe.com` on the cloud environment, and the nightly contract's
  is the `STRIPE_SANDBOX_KEY` GitHub secret; neither is ever committed;
  tag sandbox objects with a `purpose` in their metadata.
- **An item runs in one order.** Grill its decisions, one question at a time; list its specs; once agreed, write them
  with the decisions and what was rejected in a temporary `docs/<ITEM>-SPECS.md` the backlog item points at. Build
  from spec 1, putting back to the owner anything the decisions didn't foresee. After the last spec, a wide refactor
  sweep for naming and object design, above all where a comment or a helper could go through a better design or
  name. It lands on `main` only when the owner says so: then amend the ADR it shapes and the plan's rows, delete the
  specs file and the item, and renumber the rest and their cross-references.
- **A decision lives in the backlog item it shapes** until the item lands, and in an ADR when it is hard to reverse
  or crosses contexts, written when the code lands; once built, the code and its specs hold it. The ordering plan (`docs/ORDERING-PLAN.md`) holds the rules, the order's flow and the
  questions open with outsiders: what was decided and why, never how. A decision in the plan is a default: when
  building shows something new, put it back to the owner rather than ruling it out.
- **Keep `NEXT_BEHAVIOURS.md`'s ranking, urgent, important, nice to have, current**: delete a behaviour when it lands,
  with its notes and decisions, rather than striking it through or recording it as done; add one where it ranks when
  it is found, and say which is next. The same holds for every line of the file: it says what is left, never what
  was done.
- **Push failing specs to the branch only.** Before pushing to `main`, run CI's steps on the affected projects
  (`lint`, `typecheck`, `test`, `test:container`, `build`) and `nx scenario api`, both against the throwaway
  Postgres above.

