# 0045. Domain errors reach HTTP through one shared filter list

Date: 2026-08-10 · Status: Accepted · Amended 2026-11-16 — each error declares its name; none is read from its class
· Amended 2026-12-31 — a view that is not there is answered as an `Option`, not thrown

Records a decision in force since the API's first controllers, referenced by
ADRs 0031 and 0033 before it had a number, and extended during menu du jour
slice 4 (`f8511e0`).

## Context

Value objects and aggregates throw named `DomainError` subclasses (ADR 0007);
the domain packages are framework-free, so nothing below the controllers may
know what an HTTP status is. The transport needs a policy for errors crossing
that boundary — and had two gaps: per-controller mapping would be repeated and
would drift, and `ConcurrencyError` (a lost append, ADR 0028) surfaced as a
500, making every double-submit read as an incident to anything counting
error rate.

A third gap was operational, found in slice 4: filters registered in the
production module alone are invisible to tests, and vice versa. A filter added
to only the test harness passed the whole suite while production still
answered 500 — nothing boots `AppModule` in a test, so nothing would notice.

## Decision

- **`DomainErrorFilter`**, a global Nest exception filter, catches every
  `DomainError` and answers 400 with
  `{ statusCode, message: "<ErrorName> - <message>" }`. The domain throws by
  name; the edge translates. Nothing else in the API maps domain errors.
- **`ConcurrencyErrorFilter`** answers a lost append with 409: a race the
  caller resolves by retrying, not a server fault. Stream positions stay out
  of the response — the client cannot act on them, and the span already
  carries them for diagnosis.
- **`global-filters.ts` is the single registration list**, consumed by
  `AppModule` and every test harness alike, so a filter cannot exist in one
  world and not the other.

## Consequences

- Domain packages never import HTTP; a new domain error is mapped correctly
  the moment it extends `DomainError`, with no edge change.
- One error dialect for clients: `statusCode` + `"Name - message"`. The
  request-shape gate (ADR 0046) deliberately mirrors it.
- Error names travel to clients in the message. Accepted: the only consumers
  are our own frontends, and the names are the diagnosis. Each error declares
  its name, and `DomainError` requires one; none is read from the class at
  runtime, so renaming a class or minifying the build can't change what a
  client sees.
- 409 vs 400 splits "retry it" from "fix it" for the frontends' error
  handling.
- Test/production filter parity is structural, not disciplinary — the shared
  list is the fix for the slice-4 near-miss, and adding a filter anywhere
  else should fail review.

## Amendment, 2026-12-31: a missing view is an outcome

A thrown error is for a rule that was broken. A view that is not there is an expected answer: an order its webhook
has not placed yet, four in five on the demo storefront, left an error span each time `FindOrderForCustomer` threw
`UnknownOrderError`.

- **A query answers an `Option` of its view**, a `Some` or a `None` (`common`), and its controller unwraps it into
  the 404: `order.orElse(() => { throw new NotFoundException(); })`. The controller sends one message and holds no
  check. So do the customer's order, the vendor's market day, storefront and legal identity, and the public
  storefront's port.
- **A command refused still throws**, and a `@Catch` filter still gives it its status: `CancelOrder` on an order the
  book does not know answers 404 through `UnknownOrderFilter`.
- **`Option` stays small**: `orElse`, `map` and `Option.of`. A caller that would reach inside to act on the value
  wants an object of its own with two kinds, not another method.

Rejected: a thrown refusal and a filter for a missing view, for the error span; a `Result` everywhere or Effect,
refusals being thrown from inside aggregates and a throw rolling the transaction back (ADR 0036); an interceptor
turning every empty answer into a 404, the rule hidden away from its route; a Null Object view, which would be sent
as an empty view with a 200.
