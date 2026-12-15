# 0076. The api sets its Stripe destination's events at boot

Date: 2026-12-15 · Status: Accepted

Builds on ADR 0067 (Stripe's notices, payments direct) and ADR 0069 (the Stripe adapter).

## Context

Each Ordering slice that records a payment's outcome adds an event type to the payments event
destination: `v1.payment_intent.succeeded` for capture, `v1.payment_intent.canceled` for a hold
released, `v1.refund.created`, `.updated` and `.failed` for refunds, and
`v1.charge.dispute.funds_withdrawn` and `.closed` for disputes.
Workbench can't add a v1 event to a thin destination; Stripe's API can, `POST
v2/core/event_destinations/:id` with `enabled_events`, with the secret key the api already holds. A
destination's signing secret is shown once, when it is created, and the api needs it in its config
before it verifies a single event.

## Decision

- **At boot, the api sets the payments destination's events to the types its webhook takes**, from
  one list, `PAYMENT_EVENT_TYPES`, which the webhook's schema reads too. It never creates or deletes
  a destination.
- **The destination is named by its ID in config**, `STRIPE_PAYMENTS_EVENT_DESTINATION`, a `value`
  in `render.yaml` beside its signing secret, changed with the live keys.
- **A port, `EventDestinations.setEvents`**, is implemented by `StripeEventDestinations` and by
  `FakeEventDestinations`, for the api's specs and local development. A refusal, a wrong ID or a
  type Stripe doesn't know, is the adapter's to record on its trace; it resolves, as a refused
  capture does.
- **The update doesn't hold boot back.** `SubscribesToPaymentEvents`, on Nest's lifecycle hooks,
  tries it with rxjs `retry` while Stripe is unreachable, waiting as `RetryBackoff` says, and records
  each failure on a span; shutdown stops it. It never tells one error from another by its class.

## Consequences

- A deploy and a rollback carry the destination's events with them; no slice needs a hand step.
- A Stripe outage at boot delays a new event type, never a deploy.
- The api's key must be allowed to write event destinations: a secret key is.

## Rejected

| Option | Why not |
|---|---|
| Adding each type by hand | Workbench can't add a v1 event to a thin destination |
| A script run by hand | A deploy or a rollback doesn't follow it |
| The destination created in code | Its signing secret is shown once, at creation |
| Found by its URL | The API answers a destination's URL `null` unless asked, and the api doesn't know its own address |
| Found by its name | Anyone can rename it in Workbench |
| Refusing to start | A Stripe outage or a wrong ID would fail every deploy |
| Starting and only recording the failure | A new type would wait for the next restart |
| `@nestjs/schedule` | It has no backoff |
