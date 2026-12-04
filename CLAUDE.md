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
whose name ends in `_test`:

```sh
su postgres -s /bin/bash -c "/usr/lib/postgresql/16/bin/initdb -D ~/lifecycle/data -U postgres --auth=trust \
  && /usr/lib/postgresql/16/bin/pg_ctl -D ~/lifecycle/data -o '-p 5433 -c listen_addresses=localhost' -l ~/lifecycle/server.log start"
psql postgres://postgres@localhost:5433/postgres -c 'CREATE DATABASE lifecycle_test'
TEST_POSTGRES_URL=postgres://postgres@localhost:5433/lifecycle_test npx nx scenario api
```

## Pushing to `main` deploys

`render.yaml` sets `autoDeployTrigger: checksPass` on every service: a push to `main` that
passes CI goes to production. A plan that gates deploys (e.g. `MENTIONS-LEGALES-PLAN.md`
slice 8) gates *pushes*.

## Node in Claude Code web and mobile sessions

`npm ci` fails in a Claude Code on the web / mobile container:

```
npm error `npm ci` can only install packages when your package.json and
npm error package-lock.json ... are in sync.
npm error Missing: chokidar@4.0.3 from lock file
npm error Missing: readdirp@4.1.2 from lock file
```

**This is not lockfile drift.** Those containers ship Node 22 and npm 10, where
`CONTRIBUTING.md` asks for Node 24+ — and `package-lock.json` is written by npm 11, which
npm 10 cannot validate. CI runs the same `npm ci` on Node 24 and is green. Check a recent
run on `main` before believing the lockfile is broken, and do not "fix" it.

Use `npm install` to get a working `node_modules`. It takes about a minute and the test
suites run normally afterwards. It also **rewrites `package-lock.json`** into npm 10's
shape — some 300 changed lines unrelated to whatever you are working on — so restore it
when you are done:

```sh
npm install
npx nx test <project>
git checkout package-lock.json
```

Never commit a lockfile written from one of these sessions. The next `npm ci` on Node 24
is where that would land, and it would be real drift rather than this phantom.

## A push rejected with *missing necessary objects*

Seen on 22 November 2026 in a Claude Code web session: after a GitHub server error on one push, every later
push sent an empty pack (`Total 0`) and was refused with *missing necessary objects*. The session's git config
sets `push.negotiate`; pushing with it off sent the objects and went through:

```sh
git -c push.negotiate=false push -u origin <branch>
```

## Stripe's hosted pages can't be paid from a cloud session

The cloud environment's proxy adds the sandbox secret key to every request to `api.stripe.com`, the browser's
included. A Checkout page filled in from this container is refused at *Pay* with a 402, *Sending credit card numbers
directly to the Stripe API is generally unsafe*: Stripe sees raw card data sent with a secret key. Create the page by
API here, and have the owner pay it in their own browser with `4242 4242 4242 4242`.

## Working with the owner in agent sessions

The owner builds test-first with an agent, one step at a time, and reviews each step:

- **Be brief.** Replies: what changed, what failed, the one question. Commit bodies: a few lines. Don't restate
  what the owner has already seen.
- **Red, green, refactor, one cycle at a time.** Show each red, its failing output included, and wait for the
  owner before going green unless they asked for several cycles at once.
- **A red fails only its new test, on its assertion.** When the test needs scaffolding first, a preparation
  commit under a green bar touches only fakes and spec setup; production code arrives only in a green. A pin on
  code that already exists is shown red by breaking that code, then restoring it. A refusal is asserted with its
  error class, as elsewhere, even before the class exists: a row that passes early is acceptable when we know why,
  and the red says so.
- **Specs assert behaviour**, such as recorded events, never which commands were sent.
- **Start every behaviour with a use-case test in the `test` project, outside in, wherever possible.** The api
  spec comes last, as the one check that the wiring holds, through its api objects (ADR 0064); it is not the
  outer loop, and behaviour it would imply, such as a controller calling a port, belongs in a use case first.
- **Object design and clear names over helpers**, no comments in new code, and no get or set accessors (ADR 0008,
  enforced by lint). The owner questions names: offer alternatives with a recommendation.
- **Test doubles say what they are.** A fake, which works, is `InMemory…` in a package or `Fake…` in an app, and
  may offer read-back methods for what it holds; a stub, which only answers, is `Stub…` named for the type it stands
  in for, as `StubEvents` is. A spy, which records how it was called, is the exception: only where the requirement
  is the calls themselves, composed around a fake and named `Spy…`, as `SpyDataKeys` pins one key lookup per read.
  A double that should answer otherwise is a condition the fake learns, where the real service has one to name
  (`goUnreachable()`, `refuseTheSignIn()`, `answerLater()`), or else a `Stub…` that implements the port; no double
  extends a fake. A frontend facade's fake is filled by the page spec and records the commands the page sends,
  which are the page's output at its boundary (ADR 0061); the feature spec, from the facade down to
  `HttpTestingController`, covers what each command leads to. Only where a page spec needs the fake to change what it
  holds after a command, as the admin operator page's and the storefront basket's do, does the fake follow the
  store's reducers, held to them by a contract run against both (`operator.contract.ts`, `basket.contract.ts`): a
  working fake copies its reducer, so it is built only where a page cannot be specified without one.
- **Polymorphism only when it is clean.** No `instanceof`, or anything equivalent, to choose behaviour: callers send
  a message without knowing which kind of object receives it, and the kind is chosen once, where the object is
  built (lint forbids `instanceof`, `typeof` checks and type predicates in Ordering and Market Days). A refusal
  becomes its HTTP status through a `@Catch` filter, never a check in a guard or controller. The one exception left:
  `Subscriptions` tells a checkpoint conflict from a failed poll by its class, since the conflict must throw to roll
  its transaction back (ADR 0036); the Deferred list says when that changes. Prefer composition over inheritance; a contract
  that is not a DI token is an interface, which its kinds implement, and a port that is a token is implemented, not
  extended.
- **Decisions are grilled in chat, one question at a time**, never through the question dialog: options, their
  costs, a recommendation. Check Stripe facts against Stripe's docs or the sandbox and say when something is
  unverified. The sandbox key is a network secret for `api.stripe.com` on the cloud environment, never in GitHub;
  tag sandbox objects with a `purpose` in their metadata.
- **A decision lives in the backlog item it shapes** until the item lands, and in an ADR when it is hard to reverse
  or crosses contexts, written when the code lands; once built, the code and its specs hold it. The ordering plan (`docs/ORDERING-PLAN.md`) holds the rules, the order's flow and the
  questions open with outsiders: what was decided and why, never how. A decision in the plan is a default: when
  building shows something new, put it back to the owner rather than ruling it out.
- **Keep `NEXT_BEHAVIOURS.md`'s *Ordering, by importance and urgency* current**: delete a behaviour when it lands,
  with its notes and decisions, rather than striking it through or recording it as done; add one where it ranks when
  it is found, and say which is next. The same holds for every line of the file: it says what is left, never what
  was done.
- **Push failing specs to the branch only.** Before pushing to `main`, run CI's steps on the affected projects
  (`lint`, `typecheck`, `test`, `test:container`, `build`) and `nx scenario api`, both against the throwaway
  Postgres above.

