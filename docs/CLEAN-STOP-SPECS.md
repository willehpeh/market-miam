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

At the end: a refactor sweep; an ADR for the stop, or ADR 0015's amendment; this file and the item deleted.

Wordings are checked by hand against the mock-ups, never asserted by a spec.
