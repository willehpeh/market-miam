# Poll sampling: specs

Temporary: deleted when the sampler lands (`NEXT_BEHAVIOURS.md`, *Code quality*, item 12). Grilled 2026-12-23.
Nothing is built: `PollSampler` still head-samples the vendor's poll alone, 1 in 20.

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
2. **A poll is recognised by its handler span's route.** Under Express 5 the server span carries no `http.route`;
   the router instrumentation's `request handler` span does, and ends before the server span (probed 2026-12-23 on
   a minimal Nest app with the repo's packages). A change of those attribute names in an upgrade fails toward
   keeping every poll, never toward losing one, and no hand-built span in a spec would notice: spec 10. Production
   is unconfirmed: look in Honeycomb for a span named `request handler - /api/orders/today` before this lands.
   Rejected: a Nest interceptor putting the route on the server span, more code in every request's path; path
   patterns on `url.path`, each poll's path written twice.
3. **Red is every status from 400 up**, kept in full. The routine ones are kept too: the customer's order answers
   404 until it is known, about four an order, and scanners' 404s on unknown subdomains, all kept today. Rejected:
   500 and up only, a burst of 429s or 401s thinned; 500 and up with named 4xx, a list to maintain.
4. **Slow is over 500 ms, one threshold for the three**, kept in full. Estimated, not measured: about 5 ms for the
   vendor's poll, 25 to 40 ms for the storefront's dozen queries. Retune from Honeycomb's P99 of the three routes.
   Rejected: 200 ms, which keeps ordinary noise; a threshold per poll, which needs real numbers.
5. **A rate per poll**, as the table has them: the vendor's fires twelve times as often per device and stays at
   1 in 20. Rejected: one rate of 1 in 10, doubling the vendor's volume; one of 1 in 20, a handful of storefront
   traces an hour.
6. **Only the server span carries `SampleRate`**, as today. Accepted: a span of a dropped poll ending after its
   server span is exported alone; a read-only poll should not produce one.
7. **Names, offered and not yet questioned**: `PollSampling` for the processor (or `SampledPolls`, `PollTraces`),
   `Poll` for a route with its rate. It wraps the batch exporter, in `apps/api/src` beside today's sampler.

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
8. On shutdown, spans still held are passed on whole, so a deploy loses no request in flight.
9. **Open: is it worth it?** Beyond a cap of held requests, the oldest is passed on whole. Requests do end, so it
   only guards a 512 MB instance against a leak.
10. One check against the real instrumentation: a Nest request's handler span carries the route and ends before
    the server span. Whether it can run under vitest is untested; if not, the look in Honeycomb stands in for it.

## When it lands

- `PollSampler` and its spec deleted, in the green that wires `tracing.ts`.
- ADR 0026 amended: polls sampled in process once answered, the collector still deferred.
- `NEXT_BEHAVIOURS.md`: *Code quality* item 10's "head-sampled as the polls are" reworded; this file and item 12
  deleted.
- `docs/ORDERING-PLAN.md`, *Live updates*: the Honeycomb row's mitigation, and the 500-vendor estimate, which
  leaves out the storefront's poll.
