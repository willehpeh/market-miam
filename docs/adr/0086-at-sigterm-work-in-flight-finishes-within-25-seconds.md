# 0086. At SIGTERM, work in flight finishes, within 25 seconds

Date: 2027-01-01 · Status: Accepted

Builds on ADR 0015 (polling subscriptions), ADR 0083 (sweeps) and ADR 0084 (a processor's calls outside any
transaction).

## Context

Each deploy sends the old instance SIGTERM. `tracing.ts` answered it by flushing its spans and exiting, so Nest's
shutdown hooks never ran: a poll or a sweep's pass was cut wherever it stood, between a call to Stripe and the
command recording it, and the pool closed under it. Render sends SIGTERM 60 seconds after the new instance takes
traffic and kills 30 seconds later (its docs, read 2027-01-01).

## Decision

- **`main.ts` alone answers SIGTERM and SIGINT**: it closes the app, flushes the spans, then exits.
- **The stop has three steps, in Nest's own order of hooks.** When the modules are destroyed, subscriptions and
  sweeps start no new work. Before the application shuts down, `WorkInFlight`, which tracks each poll and each pass by
  name, waits for them. At the application's shutdown the pool and the LISTEN connection close.
- **The wait gives up after 25 seconds**, one limit for all the work together, and names in a warning what was still
  running. `maxShutdownDelaySeconds: 30` is written into `render.yaml`, Render's default.

## Consequences

- Work cut at the limit is as it was before: its event is tried again by the new instance, each call safe to repeat
  under its key (ADR 0068).
- A spec whose poll or pass hangs on purpose must let 25 seconds pass when it closes its app.
- Stripe, Brevo, Auth0 and a Postgres query each give up after 10 seconds, so one call fits the limit; a poll of
  several slow calls may not.

## Rejected

Waiting without a limit, Render's kill deciding; only routing SIGTERM to Nest's hooks, which removes the abrupt exit
and not the cut; a longer delay on Render; a limit of 10 seconds.
