# Poll sampling: specs

Temporary: deleted when the sampler lands (`NEXT_BEHAVIOURS.md`, *Code quality*, item 12). Grilled 2026-12-23.
Built on its branch the same day, in `apps/api/src/poll-sampling`, and not on `main`. Left: spec 9's decision, and
the look in Honeycomb once deployed.

The three polls, by route:

| Poll | Route | Kept when healthy and fast |
|---|---|---|
| The vendor's order list, every 5 s | `/api/orders/today` | 1 in 20 |
| The customer's storefront, every 60 s while live | `/api/public/storefront/:subdomain` | 1 in 10 |
| The customer's order, every 30 s until paid | `/api/public/storefront/:subdomain/orders/:marketId/:date/:orderId` | 1 in 10 |

## Decisions

1. **A poll is sampled once its response is known, in the api process**: a span processor holds a request's spans
   until its server span ends, then passes them all on or none. Rejected: head sampling by path, which decides
   before the status and duration exist and drops 19 in 20 failed or slow polls (its red, a path with a parameter,
   withdrawn); an OpenTelemetry Collector with `tail_sampling`, a second Render service to run for three routes,
   which writes no sample rate itself (its README, read 2026-12-23: a feature gate records the policy that kept a
   trace, from which a later processor could stamp one) and whose trigger stays volume (ADR 0026); Honeycomb's
   Refinery, the heaviest to run.
2. **A poll is recognised by its handler span's route, read as the span starts.** Under Express 5 the server span
   carries no `http.route`; the router instrumentation's `request handler` span does, and ends after the server
   span, so the route is taken when a span starts and a span ending after the answer follows the request's verdict
   (changed in building: the first probe was misread, the handler taken to end first).
   `poll-sampling.instrumented.spec.ts` holds this to the real instrumentation, and the built api in development
   mode kept 11 of 201 vendor polls and 8 of 101 storefront polls, each marked, its three routes mapped as the table
   has them. A change of the attribute's name in an upgrade fails toward keeping every poll, never toward losing
   one. Production is unconfirmed: look in Honeycomb for `SampleRate` on the three routes once deployed. Rejected:
   a Nest interceptor putting the route on the server span, more code in every request's path; path patterns on
   `url.path`, each poll's path written twice.
3. **Red is every status from 400 up**, kept in full. The routine ones are kept too: the customer's order answers
   404 until it is known, about four an order, and scanners' 404s on unknown subdomains, all kept today. Rejected:
   500 and up only, a burst of 429s or 401s thinned; 500 and up with named 4xx, a list to maintain.
4. **Slow is over 500 ms, one threshold for the three**, kept in full. Estimated, not measured: about 5 ms for the
   vendor's poll, 25 to 40 ms for the storefront's dozen queries. Retune from Honeycomb's P99 of the three routes:
   a constant in `answer.ts`.
   Rejected: 200 ms, which keeps ordinary noise; a threshold per poll, which needs real numbers.
5. **A rate per poll**, as the table has them: the vendor's fires twelve times as often per device and stays at
   1 in 20. Rejected: one rate of 1 in 10, doubling the vendor's volume; one of 1 in 20, a handful of storefront
   traces an hour.
6. **Only the server span carries `SampleRate`**, as today. Accepted: a request is known by its trace, so two
   requests of one trace served at once, which needs a caller sending `traceparent` and none does, would be sampled
   as one.
7. **Names, offered and not yet questioned**: `PollSampling` for the processor (or `SampledPolls`, `PollTraces`),
   `Poll` for a route with its rate, `TracedRequest` for a request's spans in flight, `Answer` for how it went.

## Specs

Each asserts what reaches the exporter.

1. A request that is not a poll is passed on whole once its server span ends.
2. A healthy, fast poll among the nineteen is not passed on at all.
3. A healthy, fast poll among the one is passed on whole, its server span marked `SampleRate: 20`.
4. A poll answered 400 or above is passed on whole, unmarked, whatever its trace id.
5. A poll slower than 500 ms is passed on whole, unmarked.
6. Each poll keeps its own rate: the same trace id is kept for a customer's poll at 1 in 10 and dropped for the
   vendor's at 1 in 20.
7. A span outside any request, a subscription's poll or a sweep, is passed on as it ends and never held.
8. On shutdown, the ended spans of a request still in flight are passed on, as they were before sampling; its
   server span, not ended, is lost to the deploy as it always was.
9. **Open, not built: is it worth it?** Beyond a cap of held requests, the oldest is passed on whole. Requests do
   end, so it only guards a 512 MB instance against a leak.
10. One check against the real instrumentation, on a small Nest api: a healthy, fast poll among the nineteen is not
    exported, one among the one is, marked.

Specs 1 to 8 and 10 are built; 6 passed as written and was shown red by breaking the code.

## When it lands

- ADR 0026 amended: polls sampled in process once answered, the collector still deferred.
- `NEXT_BEHAVIOURS.md`: *Code quality* item 10's "head-sampled as the polls are" reworded; this file and item 12
  deleted.
- `docs/ORDERING-PLAN.md`, *Live updates*: the Honeycomb row's mitigation, and the 500-vendor estimate, which
  leaves out the storefront's poll.
