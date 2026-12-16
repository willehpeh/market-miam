# Contributing to MarketMiam

Thanks for your interest in MarketMiam. Contributions are welcome — with two
caveats up front. First, this is the codebase of a commercial product that
happens to be free software, not a community-run project — see
[Licensing](#licensing-and-the-commercial-product) below for what that means
for your contribution. Second, this is a deliberately opinionated codebase. Event sourcing,
CQRS, hexagonal architecture, and outside-in TDD are not incidental choices,
and pull requests that cut against them are unlikely to land, however good the
code. Read this page first and you'll save us both a review round.

## Before you start

- Skim the [README](README.md) for the shape of the monorepo.
- Skim [`docs/MARKET_MIAM.md`](docs/MARKET_MIAM.md) for what the product is
  and who it serves.
- Check [`docs/adr/`](docs/adr/README.md). Most "why is it done this way?"
  questions are answered by an ADR, and a PR that reverses a recorded decision
  without discussing it first will be closed with a pointer to the ADR.

You don't need an issue to open a PR — small fixes are welcome directly. For
anything larger, opening an issue first is a kindness to yourself: it lets us
agree on the approach before you invest the effort.

## Getting set up

You'll need Node 24+ and Docker (for Postgres and Testcontainers).

```sh
npm ci
docker compose up -d           # local Postgres
npx nx serve api               # run the backend
npx nx serve vendor-frontend   # run a frontend
```

Running the tests:

```sh
npx nx test test               # the social test suite (see test/README.md)
npx nx test <project>          # a project's own tests
npx nx test:container test     # against a real Postgres (Testcontainers)
npx nx test:tenant api         # against a real Auth0 test tenant, by hand (see the spec's header)
npx nx scenario api            # the api's scenarios on Postgres, a vendor's whole life among them
npx nx mutation test           # Stryker mutation testing
npm run test:all               # everything
```

Mutation testing and the scenarios run nightly too (`.github/workflows/nightly.yml`), not in CI.
Anything that runs on Postgres can use a database you already have instead of a container: point
`TEST_POSTGRES_URL` at a throwaway one whose name ends in `_test`, which the harness migrates and
empties.

## How this codebase works

None of this is a checklist you'll be graded against — the real gate is that
CI is green and the change fits the architecture. But this is how the code you
are modifying was written, and changes read best when they match it:

- **Outside-in TDD.** Behaviour is driven from the social test suite in
  [`test/`](test/README.md) through public surfaces — use cases, projections,
  processors, port contracts — not by unit-testing internals. Fakes live only
  at the boundaries ([ADR 0006](docs/adr/0006-outside-in-tdd-with-fakes.md)).
  Start a change by writing or extending a test there.
- **The domain is framework-agnostic.** Packages under `packages/` know
  nothing about NestJS or Angular. Framework glue lives in `apps/` and the
  `*-nestjs` adapters. Nx enforces the boundaries; don't fight the lint rule,
  it's telling you the code is in the wrong place.
- **Tell, don't ask.** Aggregates and value objects expose behaviour, not
  state ([ADR 0008](docs/adr/0008-no-getters-setters.md)). If you find
  yourself adding a getter to make a test pass, the test is probably in the
  wrong place.
- **Validation lives in constructors** for value objects
  ([ADR 0007](docs/adr/0007-value-object-constructor-validation.md)) and in
  Zod at the transport edge
  ([ADR 0046](docs/adr/0046-request-shape-gated-by-zod-at-the-transport-edge.md)).
- **A developer's slip fails before it ships, never on a user.** A route that
  takes `@CurrentVendor()` without `JwtAuthGuard`, or a controller that runs
  the operator lineage without `OperatorAuthGuard` on its class, fails lint
  (`eslint-rules/`). Should one get past it, it answers the server's own
  logged 500, never a 401 or 403 that blames the caller.
- **The frontends hold their state in NgRx, behind facades**
  ([ADR 0061](docs/adr/0061-admin-app-layers-like-the-vendor-app.md),
  [ADR 0071](docs/adr/0071-the-storefront-layers-like-the-other-apps.md)). In
  an effect that calls the api, the higher-order operator (`switchMap`,
  `concatMap`, `exhaustMap`) sits in the effect's main pipe, and the `map` to
  the success action and the `catchError` sit on the call's own pipe. A
  `catchError` in the main pipe replaces the effect's stream at the first
  error, and the effect stops listening for good. `rxjs-x/no-unsafe-catch`
  fails lint on one in the main pipe of a `*.effects.ts` file.
- **Side effects follow state through the store, not through a signal
  `effect()`.** A value derived from state is a `computed`, or a
  `linkedSignal` where the user can override it, never an effect writing a
  signal. A side effect that follows the app's state (asking the api, a timer,
  the page's head, emptying the basket) is an NgRx effect over actions or a
  selector, `{ dispatch: false }` when it dispatches nothing: it runs alike on
  the server and in the browser, and needs no component alive. Work on a
  component's own DOM, or in answer to a gesture, stays in that component: in
  its event handler, or in `afterNextRender` where the DOM must exist first.
  A signal `effect()` only where none of these fits, with the reason in its
  commit.
- **A vendor form flags a mistake when the vendor tries to save.** Its submit
  button is never disabled and says nothing under it; the form has
  `novalidate`, so the browser's own bubble never comes first. A press saves
  nothing incomplete and flags each field that cannot be taken, with
  `aria-invalid` and a message that describes it, until that field changes:
  `core/attempt.ts` records what the vendor pressed with.
- **A vendor screen says when a load failed.** It holds the feeds it cannot
  stand without as one `Feeds` (`core/feeds.ts`), shows a spinner while any is
  loading, and *… n'a pas pu être chargé* with *Réessayer* in place of itself
  when any failed, never an empty list or a blank form. A feed that only adds
  a hint (the selling record, the unrated days, the dashboard's legal
  identity, the catalogue's prices switch) degrades quietly.
- **Architectural changes get an ADR.** If your change makes a decision the
  next person would ask "why?" about, add a short ADR in `docs/adr/`
  following the existing format. Small fixes don't need this ceremony. An
  ADR states the rule a route follows, never its path: the controllers and
  their specs hold the paths, and a path quoted in an ADR goes stale with the
  next rename. A third party's endpoints, such as Stripe's, may be named.

## Pull requests

- Keep PRs small and focused — one behaviour or fix per PR.
- Say what the change does and why, in the description. Link an issue or ADR
  if one exists.
- CI runs `lint`, `typecheck`, `test`, `test:container`, and `build` on
  affected projects. Run them locally first; `npx nx affected -t lint
  typecheck test` catches most of it.
- Mutation testing runs separately. You don't have to run Stryker for every
  PR, but if you're touching the domain packages, surviving mutants in your
  new code will come up in review.

Review here is direct. Comments are about the code, never about you, and
pushback on an approach is normal — several ADRs exist precisely because a
first approach didn't survive scrutiny. If a PR doesn't fit the project's
direction it will be declined with an explanation, and that's not a judgment
of its quality.

## AI-assisted contributions

Using AI tools to write code here is fine — much of this codebase was built
with them. Two expectations:

1. **You own every line.** You've read it, you understand it, you've run the
   tests, and you can defend it in review. "The model wrote it" is not an
   answer to a review comment.
2. **Disclose substantial generation.** If a change is substantially
   AI-generated, say so in the PR description. It changes nothing about
   whether it's accepted — it just helps review focus on the right things.

Unreviewed, machine-generated PRs are closed without discussion.

## Licensing, and the commercial product

Be aware of what you're contributing to: **MarketMiam is a for-profit
product.** The hosted service is run commercially by its author. The code is
[AGPL-3.0-or-later](LICENSE) deliberately, not incidentally — anyone is free
to study it, self-host it, fork it, or build a competing service on it, on the
condition that they share their source in turn. If contributing to a codebase
that also powers a commercial service isn't a trade you want to make, that's
a perfectly good reason not to contribute.

The trade is symmetric, though, and the symmetry is the point. This code is
open source permanently, by construction. By submitting a contribution you
agree that it's your own work (or that you have the right to submit it) and
that it's licensed under the same terms — inbound = outbound. There is
deliberately no CLA: copyright stays dispersed among everyone who
contributes, which means no one — not the author, not an acquirer, not a
future maintainer — can ever relicense the project proprietary. The AGPL was
chosen to make a rug-pull as close to impossible as licensing can make it,
and declining to collect a CLA is what locks that promise in.

## Community

Be the kind of person you'd want at the next stall over. The
[Code of Conduct](CODE_OF_CONDUCT.md) applies to all project spaces —
issues, PRs, reviews, and discussions.
