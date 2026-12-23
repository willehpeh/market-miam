# 0026. Event-based observability with OpenTelemetry

Date: 2026-06-21 · Status: Accepted · Amended 2026-12-23

## Context

We want high-cardinality, event-based observability (the Honeycomb/Majors
"wide events" model) across the platform. We run on Render, so the ingress
edge is not instrumentable; the process boundary is the earliest point we
control. The write path is CQRS over an event log (ADR 0002, 0011) and
read/reactive work happens asynchronously in polling subscriptions feeding
`Projection` and `Processor` handlers (ADR 0015), so causal context is lost
across the commit boundary unless we carry it ourselves.

## Decision

Use OpenTelemetry tracing as the substrate: a span is a wide event, and we
make spans fat rather than emitting many thin logs. One root span per HTTP
request (auto-instrumentation). Instrument command/query dispatch and the
event-store append as child spans of the request. At append time, inject the
W3C trace context into event metadata alongside `vendorId` (ADR 0014).
Asynchronous consumers do **not** continue the request's trace: each consumed
event starts a new trace per handler with a span *link* back to the producer
(OTel messaging conventions), keeping traces bounded under processor→command
fan-out. Domain code stays pure — context is ambient via `AsyncLocalStorage`
and all annotation lives in adapters. Export OTLP directly to the vendor for
now; a collector and tail-based sampling are deferred (DEFERRED.md).

## Consequences

- Instrumentation extends the `@nestjs/cqrs` bus and the store/subscription
  adapters; the domain packages gain no observability dependency.
- `processing.lag_ms` (commit-time to handle-time) on every consumer span
  becomes the read-model freshness SLO — a signal a CRUD system lacks.
- Trace context is plumbing, not domain fact: it lives only in metadata, is
  optional on rehydration, and event replay tolerates its absence without
  resurrecting old traces.
- Per-deploy comparison works by stamping `RENDER_GIT_COMMIT` as a resource
  attribute; `vendor.id` is the primary high-cardinality dimension.
- Running an OTel Collector and tail sampling is deferred until volume
  warrants it (DEFERRED.md).
- Amended 2026-12-23: the three polls, the vendor's order list, the
  customer's storefront and the customer's order, are sampled in the api
  process once answered, by a span processor ahead of the batch exporter
  (`apps/api/src/poll-sampling`). A request's spans are held until its
  server span ends. A poll answered 400 or above, or slower than 500 ms, is
  exported whole; of the healthy rest, 1 in 20 of the vendor's and 1 in 10
  of the customer's two, the server span marked `SampleRate` so Honeycomb
  counts the others. Under Express 5 the server span carries no route and
  ends before the handler span that does, so a poll is recognised by the
  route read as its handler span starts, and a span ending after the answer
  follows the request's verdict; a renamed attribute fails toward keeping
  every poll, and one spec holds the processor to the real instrumentation.
  A request is known by its trace: two requests of one trace served at once
  share an entry that is then never removed (found 2026-12-23, in the
  backlog). No caller of ours sends `traceparent`, but any caller may. The 500 ms is
  an estimate, to retune from the three routes' P99. Rejected: head
  sampling by path, which drops failed and slow polls with the rest; a
  collector's `tail_sampling`, a second service that writes no sample rate
  itself; a cap on held requests, since requests end. The collector stays
  deferred.
