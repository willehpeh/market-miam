# A clean stop at SIGTERM

Temporary: the specs and decisions of backlog item 3 (*Important*), deleted when it lands.

## Decisions (2027-01-01)

- at SIGTERM the api starts no new work, lets the poll or pass in flight finish, closes the pool and the LISTEN
  connection, flushes its spans, then exits
- it gives up after 25 seconds, saying what was still running, inside the 30 seconds Render waits before it
  kills (Render's docs, read 2027-01-01); `maxShutdownDelaySeconds: 30` written into `render.yaml`, to confirm
- to look at while building: the customer-details sweep deletes keys then records the erasure, with no
  transaction seen around the two; and the outside services' own timeouts against the 25 seconds
- rejected: waiting without a limit, Render's kill deciding; only routing SIGTERM to Nest, which removes the
  abrupt exit and not the cut; a longer delay on Render; a limit of 10 seconds

## Specs

Api:

1. On shutdown, a poll in flight finishes before the app has closed, and no new poll starts.
2. The same for a sweep's pass.
3. Work still running after the limit does not hold the stop; what was running is said.
4. The pool closes after the work in flight, not under it.
5. `main.ts` and `tracing.ts`: SIGTERM closes the app before the process exits. Not held by a unit spec: checked by
   sending the signal to a running api and reading its logs.

## Where the build stands

The five specs are built on the branch; nothing is on `main`. How it was built, for the owner to question:

- `WorkInFlight` tracks each subscription's poll and each sweep's pass by name; new work stops when the modules are
  destroyed, the wait comes before the application's shutdown, and the pool and the LISTEN connection close after it,
  in Nest's own order of hooks
- the 25 seconds are one limit for all the work together; what is still running then is named in a warning
- `main.ts` alone answers SIGTERM and SIGINT: it closes the app, flushes the spans, then exits; `tracing.ts` no
  longer exits by itself
- `maxShutdownDelaySeconds: 30` is in `render.yaml`, Render's default written down; the owner has not said yes to it
- seen on 2027-01-01: the built api, idle, sent SIGTERM, logged *Stopped* and left no connection to Postgres, within
  two seconds. A stop with work in flight was seen only in the specs, not on a running api
- looked at: the customer-details sweep deletes keys then records the erasure with no transaction around the two; a
  stop between them leaves the record for the next hourly pass, which deletes nothing more and records it. Stripe,
  Brevo, Auth0 and a Postgres query each give up after 10 seconds, under the limit for one call

At the end: a refactor sweep; an ADR for the stop, or ADR 0015's amendment; this file and the item deleted.

Wordings are checked by hand against the mock-ups, never asserted by a spec.
