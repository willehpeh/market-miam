# Observability Plan (ADR 0026)

Remaining work + invariants for event-based observability with OpenTelemetry. Tracks [ADR 0026](adr/0026-event-based-observability-with-opentelemetry.md). A span is a wide event — fat spans, not many thin logs.

## Shipped
Producer steps 1–3 (command-dispatch span; event-store append/load spans; `traceparent` into event metadata) and consumer steps 5–6 (new-trace-per-handler + span link to producer + `processing.lag_ms`). The consumer handle span is emitted by the subscriptions' `SubscriptionTracing` itself for every discovered projection and processor (inlined per ADR 0044; originally a `TracingEventHandler` wrapper) — uniform, no per-projection wiring. First processor→command fan-out (`StorefrontOpener`): the dispatched command and its appended event run on the opener's own consumer trace (child of the handle span), linked back to the request rather than threading the request trace through. Commits `1964004`, `bc3f826`, `8fc68e1`, `efbb5ab`, `662b08c`, `d2e4599`, `3b2e26b`, `696ba33`, `e481fa2`, `8115c96`, `944c49f`, `74acc02`; `*-tracing.spec.ts` in `apps/api`.

Read side — `QueryGateway` span: `QueryGateway` port (`event-sourcing`) mirrors `CommandGateway`; `TracingQueryGateway` (`apps/api`) wraps `@nestjs/cqrs` `QueryBus`, span-only — **payload-blind** (`query.name` only), **no lineage** (reads cause nothing), no append. Drives `GET /storefront` → `FindVendorStorefront` query + `@QueryHandler` → `VendorStorefrontViews`. `vendor.id` is deliberately **off** this seam (would break payload-blindness; it belongs to the deferred per-type extractor, step 4). No lint rule — command handlers have none, and a missing `@QueryHandler` throws loudly at `QueryBus.execute` (not the silent never-runs hazard the projection/processor rules guard). `query-dispatch-tracing.spec.ts`.

## Remaining
4. **Per-type intent/outcome attributes** — adapter-side per-type extractors in `apps/api` (allow-list per command/event type; exact-match-tested = PII guard). Dispatch span ← command; append span ← events. No handler span (handlers in `packages/market-days` stay OTel- and telemetry-free).

   **Started on the command side.** `SetMarketDayMenu` gained its entry point (`PUT /market-days/:marketId/:date/menu`, menu du jour slice 4) and ships `menu.item_count` with it, taken ahead of the value gate: the dish count per day is the baseline the waste-watch feature measures against, so it is wanted from the pilot's first day rather than retrofitted over an empty history.

   The rest stay deferred on value, not readiness. `AddItemToCatalogue` is dispatched in production (`POST /api/catalogue`, `CatalogueController`) carrying a safe aggregatable `price` (integer cents), but with no real vendors an `item.price` attribute aggregates over nothing, and the dispatch span is already payload-blind so there is no leak to fix. `EditStorefrontInformation` (`PUT /storefront`) has an entry point but an all-free-text payload (`name`, `description`) — nothing safe beyond `vendor.id`, already on the span. Do those when launch brings real catalogue writes worth aggregating (`item.price`, `item.has_image`).

   **Design — command half built, event half still on paper.** `apps/api/src/app/event-sourcing/command-attributes.ts` exists and is spread into `tracing/command-gateway.ts`; `event-attributes.ts` is not built, since nothing yet instruments an event. Each is a `Record<string, (msg) => Record<string, AttributeValue>>`, default empty, opt-in per type (`registry[key]?.(msg)` → missing key adds nothing, baseline unchanged). Spread the lookup into the existing `setAttributes` in `tracing/command-gateway.ts` (key `command.constructor.name`) and the append span in `packages/event-sourcing/src/adapters/application.event-store.ts` (key `events[0].type`, read `events[0].payload`). May import domain types from `@market-miam/market-days`. (`@opentelemetry/*` in `packages/event-sourcing` is now the norm — ADR 0044 — but the *extractors* stay in `apps/api`: they encode app-specific attribute policy, and the domain package `market-days` stays telemetry-free.) Rules: raw value OK for non-PII public data (`item.price` raw — list price, not sensitive revenue); free-text → derived scalars only (`*.has_image`, `schedule.day_count`, `menu.item_count`), never raw text. Guard: extend the exact-match `toEqual({...})` assertions in `tracing/command-gateway.spec.ts` (the file this plan previously called `command-dispatch-tracing.spec.ts`); each instrumented command gets a social test through its real production entry point (no entry point ⇒ not ready). Those exact-match assertions are what keeps the opt-in honest — adding an entry for an uninstrumented command breaks them, so a leak cannot land quietly. Optional later: ESLint `no-restricted-imports` banning `@opentelemetry/*` in `packages/market-days` (the domain package; `packages/event-sourcing` legitimately imports it per ADR 0044 — matches the `projection-decorator` / `processor-decorator` custom-rule pattern; today the invariant is structural/ADR only).

5. **Stuck-subscription alert** — page when a subscription (esp. a **processor**) stops making
   forward progress. A processor's failing event is set aside and alerts, and a stuck
   projection is paged on too (ADR 0082). The api's four sweeps are judged on the same
   route, `sweep-failing` for one failing five tries in a row or silent, each order or pass
   that failed leaving a `sweep failure` or `sweep pass failed` error span (ADR 0083).

   **Shipped with live-mode slice 1** — decision 24 of `LIVE-MODE-PLAN.md` called the
   evidence gate: a lagging projection now means a sold-out dish stays on sale. Built as
   designed below (`subscription-health.spec.ts`), with one delivery revision recorded in
   the last bullet. Point any free uptime monitor at `GET /api/health` — that is the pager.
   The pre-existing detection context, kept for the record: each failed poll emits a
   `logger.error` (Render logs) **and** an `event-handler handle` error span (emitted by the subscriptions' `SubscriptionTracing`) in Honeycomb
   (`exception.slug: 'event-handler-failed'`, `event.type`, `vendor.id`, status ERROR). With the
   current **1:1 event-type→consumer** mapping, `event.type` already identifies the stuck consumer,
   and repetition shows it isn't recovering. So the sharpening below only earns its keep once one of:
   (a) real vendors / launch — a silent stuck processor breaks onboarding and nobody's tailing logs;
   (b) two consumers handle the same event type — breaks the 1:1 identifiability; (c) the first real
   stuck-subscription incident.

   **Design, as built.** OTel approach = a **span, not a metric** (the exporter is
   `exporter-trace-otlp-proto` — traces only; a metric would need a whole metrics pipeline). Emit a
   zero-duration error span from the retry handler, which is the only seam that knows recovery depth:
   - `startPolling` iterates `this.consumers` (not `.map(c => c.subscription)`) so `wakeSubscription`
     closes over `name` + `kind`.
   - In the `retry({ delay: (error, retryCount) => … })` callback (`resetOnSuccess: true`, so
     `retryCount` = consecutive-failure depth), alongside the existing `logger.error`, emit
     `trace.getTracer('subscriptions').startSpan('subscription poll failed')` with attributes
     `subscription.name`, `subscription.kind`, `subscription.retry_count`,
     `exception.slug: 'subscription-poll-failed'`; `recordException`; status ERROR; `end()`.
     `startSpan` (not `startActiveSpan`) — standalone wide event, no children.
   - The span code stays kind-agnostic (just tags `kind`). ~~Honeycomb owns the policy:
     Trigger on `MAX(subscription.retry_count) WHERE subscription.kind = "processor"` grouped
     by `subscription.name`, ~10-min window, `> 5` → page~~ — revised at build time: the free
     tier had no trigger slot, so the policy lives in `GET /health` (`health/health.controller.ts`)
     instead — 503 once a **processor** exceeds five consecutive failures, projections
     reported in the body but never paged on (paged on too since ADR 0082), checkpoint conflicts never counted, a
     successful poll clears the count (`Subscriptions.status()`). An external uptime monitor
     polling the route is the pager. Recorded cost: changing the policy is a deploy, not a
     query edit. The trigger as struck stays creatable unchanged if a slot ever frees — the
     span carries everything it needs.
   - Test: `InMemorySpanExporter` harness + a throwing stub handler + fake timers → assert a finished
     `subscription poll failed` span with `subscription.kind: 'processor'`, `retry_count ≥ 1`, ERROR.
     The existing "logs the failure and keeps polling" test still passes (`logger.error` kept).

## Deferred (per ADR)
- OTel Collector + tail-based sampling — until volume warrants (tracked in the root `NEXT_BEHAVIOURS.md`).

## Testing harness
Hermetic span capture: test-only `NodeTracerProvider` + `InMemorySpanExporter` + `SimpleSpanProcessor`, registered once (global provider is set-once per process), `exporter.reset()` between tests, no auto-instrumentation — so `getFinishedSpans()` holds only our spans.

Synthetic for mechanism, real-domain only for content-bearing spans:
- Generic machinery (new-trace/link/lag, no-link fallback, failure paths) is parametric over type → tested with a synthetic event at the decorator unit level (`tracing.event-handler.spec.ts`). Coupling to a domain flow only makes it brittle to that domain's rules.
- Real-domain social test only where exact-match attributes are a genuine PII guard (a span handed a content-bearing message). Today: dispatch span proven blind to `RegisterVendor.email` (`command-dispatch-tracing.spec.ts`); the deferred content-rich handler span is next.
- Consumer path keeps one thin wiring smoke test (`storefront-consumer-tracing.spec.ts`): `Subscriptions` wraps a discovered projection. Failure paths driven by a stub whose `append`/`handle` throws.

## Attribute policy — default-rich, PII-safe by seam
Default is rich, not minimal: attach any non-PII context in hand — high-cardinality domain context is what `BubbleUp`/`group by` need. "No speculative surface" is about code surface (facades, methods that rot), not data; span attributes don't transfer.

Two seams keep richness from costing purity or leaking PII:
- **Bus/store span** — opens the event from ambient `Lineage` metadata + message constructor name (`command.name`, `event.type`, `vendor.id`, correlation/causation). Structurally blind to message fields → cannot serialize a payload (no `JSON.stringify`, no accidental `email`).
- **Command handler** — application-layer seam holding command, resulting state, emitted event. Domain attributes added here explicitly, one `setAttribute` at a time. Pure domain packages never import OTel.

No automatic serialization path anywhere: every attribute is a deliberate, reviewable line, default empty, opt-in per field. Prevents accidental bulk leakage (dumping a whole command/event); does not prevent a deliberate mistake (explicitly stamping `email`) — that is caught by review against this policy.

Excluded/projected: never put PII on a span (`email`, names, phone). Sensitive-but-useful → derived projection (bucket `amount.bucket`, count, boolean, hash), never raw. Free text (descriptions, blurbs) is unbounded-cardinality and not aggregable — leave off unless a concrete need arises.

Caveat: `vendor.id` rides every span as the high-cardinality key — a business handle today, acceptable. If the vendor identity scheme ever becomes an email or person's name, this policy breaks; treat that change as a trigger to re-evaluate.

## Domain-purity invariant (ADR)
Instrumentation only extends the `@nestjs/cqrs` bus and the store/subscription adapters. Domain packages gain no observability dependency. Hold this line on every step above.
