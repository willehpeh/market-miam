# The storefront's cache: specs

Temporary: deleted when the cache lands (`NEXT_BEHAVIOURS.md`, *Code quality*, item 12). Grilled 2026-12-23.
Built on its branch the same day, in `apps/api/src/app/public-storefront`, and not on `main`. Left: the names to
question, and the look in Honeycomb once deployed.

Taken ahead of its trigger, to cut the server's load. The customer's storefront read
(`GET /api/public/storefront/:subdomain`) costs about a dozen queries, and each viewer of a live market asks once a
minute. The database's 0.1 CPU is assumed, not measured, to be what gives first. Cached, the read costs at most one
computation per stall per 30 seconds; with one or two viewers a stall there is almost nothing to save.

## Decisions

1. **A class of the repo's own, a map in the api's memory**, each instance its own, emptied by a restart: what it
   keeps is derived, and a restart costs one computation per stall. The same shape as the rate limits' windows.
   Rejected: Nest's cache module, a dependency that caches "coming soon" too and shares no computation in flight;
   Render's free Key Value store (25 MB, 50 connections, emptied at any restart, one per workspace, "not for
   production", read 2026-12-23), a network hop and a failure to handle on each read, worth it once the api runs a
   second instance; a table in Postgres, still a query per read on the assumed bottleneck; caching at Render's
   edge, not shown to apply to api responses.
2. **An answer is cached for 30 seconds.** A sold-out dish shows at worst 90 seconds late to a customer watching,
   against 60 today; a vendor who edits a dish and opens their storefront sees the old one for up to 30 seconds.
   Queries saved: about a third with 3 viewers a stall, 80% with 10, 93% with 30. Rejected: 15 seconds, which pays
   only from about five viewers; 60 seconds, a minute's wait for a vendor checking an edit; cached until the
   stall's next event or clock boundary, the freshest and the most to build, the database's notification saying
   nothing of whose event landed.
3. **Only a published storefront is cached.** "Coming soon" costs 2 queries and an unknown subdomain 1, neither is
   polled, a vendor who publishes sees it at once, and scanners' random subdomains cache nothing. A storefront
   unpublished, or a vendor erased, is still served for up to 30 seconds. Rejected: every subdomain naming a
   vendor, the first look after publishing 30 seconds stale; everything, 404s included, which needs a cap.
4. **The whole answer is cached, the clock's part included**: at opening a page loaded in the first 30 seconds can
   say the market has not started, at closing it can show it open 30 seconds more, and *Check out* refuses an order
   tried then, as it does today for a page not yet refreshed. Rejected: expiring early at a market's start or end
   or a pause's end, more code and more ways to be wrong about a boundary; caching only what events decide, the
   read split in two.
5. **Reads arriving while an answer is computed share that computation**; one that fails is not cached, and the
   reads waiting on it fail with it. Rejected: each read computing its own, ten first loads from a QR code costing
   ten computations; serving the expired answer while one read recomputes, staleness with no firm bound.
6. **`cache.hit`, a Boolean on the request's span**, on every storefront read: true for a read answered from the
   cache and for one that waited on another's computation, false whenever the answer was computed, "coming soon"
   and unknown subdomains included. Honeycomb then gives the share of reads that ran no query; filter on status 200
   to leave the 404s out. Rejected: no mark, the saving judged from the database's CPU graph alone; the values
   `held` and `computed`; a hyphenated name, every other attribute being dotted.
7. **The api's test apps cache nothing by default**, their clock not moving: a spec that changes a storefront and
   reads it again would get the cached answer, and a scenario retrying a read until it agrees would wait out its
   deadline. Spec 9 alone turns the cache on. The production-like harness of the scenarios caches nothing either:
   with the cache on, the two scenarios that erase a vendor waited out their deadline for her storefront to go.
   The api in development mode caches nothing either, so a local edit shows on the storefront at once:
   `storefrontsFor` chooses by `NODE_ENV`, as the sign-in's verifier is chosen, and every other value caches.
8. **Words**: cache, cached, a cache hit; never hold or held (the owner, 2026-12-23).
9. **Names, to question**: `Storefronts`, what answers a subdomain, which the controller asks; `QueriedStorefronts`,
   today's controller body, computing the answer; `StorefrontCache`, wrapping it. One entry per published stall,
   replaced when read after it expires; no eviction, no cap.

## Specs

Each asserts what a read answers. The answer is composed in the api across three contexts, so no use case in `test`
comes first: the cache's own specs, then the api's.

The cache, with a stand-in for the computation and a clock the spec moves:

1. A published storefront read again within 30 seconds answers as it first did, whatever has changed since.
2. Read again once 30 seconds have passed, it answers as the stall is now.
3. A storefront not yet published is not cached: read again at once, it answers as it is now.
4. An unknown subdomain is not cached. May pass early.
5. Each subdomain's answer is its own. May pass early.
6. Reads arriving while an answer is computed share that one computation: a spy, the requirement being the number
   of computations.
7. A computation that fails is not cached: every read waiting on it fails, and the next read computes afresh.

8. `cache.hit` on the request's span: false for the read that computes, true for one answered from the cache and
   for one that waited. In the cache's own spec, the request's span staged as the HTTP instrumentation exposes it;
   one more spec holds it to the real instrumentation, on the server span.

In the api:

9. One wiring check through HTTP: a published storefront changed and read within 30 seconds answers as before, and
   after 30 seconds as changed.

All nine are built, with two more for development mode. 4, 5, 6, the waiting read of 8, the real-instrumentation
spec and the pin on every other `NODE_ENV` passed as written and were shown red by breaking the code. On the built api in development mode, 201 reads of a published storefront in a few
seconds: every exported trace said `cache.hit` true and none ran the storefront's query.

## When it lands

- `docs/ORDERING-PLAN.md`, *Live updates*: the storefront's read is cached for 30 seconds, and the 500-vendor
  estimate's note on the storefront's refresh.
- In Honeycomb once deployed: the share of storefront reads with `cache.hit` true.
- This file and item 12 deleted.
