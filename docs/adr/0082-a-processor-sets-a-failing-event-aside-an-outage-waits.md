# 0082. A processor sets a failing event aside; an outage waits

Date: 2026-12-27 · Status: Accepted

Builds on ADR 0015 (polling subscriptions), ADR 0036 (the checkpoint's compare-and-set) and ADR 0050 (the health
check). Reverses *freeze and alert* (`docs/archive/DEFERRED.md`) for processors.

## Context

A processor handles events in order and never moved past one that threw, so one vendor's failing event stopped every
vendor's later ones: nothing captured, no code sent, for as long as it failed. The outage of 2026-12-21 had that
shape, and Stripe's `403 account_invalid`, for an account the platform has no access to, was a second case waiting.

## Decision

- **A processor sets an event aside after seven failed tries**, about a minute (1, 2, 4, 8, 16, then 30 s apart), and
  handles the ones behind it. Each capture, release, refund, email or account stands alone, so a later one needs no
  earlier one. The subscription counts through a `Tries` it is given, in memory, of the event it is on: a restart or a
  second instance begins again.
- **`FailedEvents` is a list of references**: the processor, the event's position, the tries, the time, the error's
  type and code, never its message, which can hold an address. The event stays in the log. The entry is written in the
  transaction that moves the checkpoint, so an event is never neither listed nor tried.
- **An outage waits and never counts**: a failure that stops every vendor, no answer, a 429, a 5xx, a refusal of the
  platform key, spent Brevo credits. `Outages` lists their error classes, each module adding its own beside its
  adapter's wiring. A caught value has no type to send a message to, so the class is checked there, the third
  exception to the rule on `instanceof`, beside two that are catch sites too. A database outage needs no rule: the
  list is unwritable too.
- **A projection's event is never set aside.** Its failure is a bug, fixed by a deploy, after which it goes on; set
  aside, its view would stay wrong, nothing in production starting a rebuild.
- **The health check answers 503** while the list isn't empty (`events-set-aside`), and for a processor or a
  projection failing more than five times in a row or silent for 15 minutes (`stuck`), so the uptime monitor alerts
  without depending on Brevo.
- **The repair is by hand, from the admin dashboard**: *Run again* runs the processor's handler on that one event,
  once, in the operator's request, in one transaction with taking the entry off, and answers `handled` or `failed`, a
  failure kept on the entry with one more try; *Dismiss* only takes the entry off. Either is refused, 404, for an
  event not on the list, and leaves a span naming the operator.
- **No refusal is skipped any more**: a capture, release or refund Stripe refuses, and an email Brevo refuses, fail
  with an error carrying the service's code, and are set aside in their turn (ADR 0069 and ADR 0078, amended).

## Consequences

- A second failure raises no new alert while a first is listed: the route already answers 503.
- A refusal Stripe's own notices settle, a hold expired or cancelled just before its capture, a payment already
  refunded, a capture retried past its key's 24 hours, costs an alert and a *Dismiss*.
- *Dismiss* leaves what the event would have done undone: a hold it leaves is still to be released.
- Events a *Run again* records continue the original event's lineage; the operator is on the span only.
- A class left off `Outages` counts as a try, which shows on the list. In development the in-memory adapters' outages
  are on no list; the key store's is, though in production the key store is the database.
- A count whose event was then handled, and whose checkpoint then conflicted, is not cleared: in Postgres the conflict
  rolls the entry back; in memory it stays.
- The admin app and the api deploy together: the section calls routes an older api answers 404 to.

## Rejected

Everything waiting, as before. Setting aside the vendor's later events too, more to track for the same result. A queue
(`FailingEventQueue`), nothing taking the events out in order and nothing still trying them. The number of tries
alone, an outage setting every event aside; trying the next event to tell the two apart, events then out of order.
Five tries, too short for an object Stripe doesn't find just after announcing it; ten, two and a half minutes for
every other vendor; a durable count. The adapters reporting an outage through shared state, a guess that one lost
permission undoes; ports answering *unreachable*, an answer a handler can drop, the event then lost; a base class,
which Ordering's errors would extend to say whose service failed. An email as the alarm, its processor perhaps the one
that failed. Running an event again automatically, a Saturday's hold captured on Sunday for a meal never collected;
marking the entry for the processor to run, a third state; seven tries on *Run again*, the events behind it waiting
again. The vendor's ID copied into the entry, a second place to erase. Both kinds, projections too, with a *Rebuild*
button now.

## Amendment (2026-12-28): ADR 0084

`Tries` is told of a failure and answers the entry to set aside, or nothing; the processor's subscription writes it with
its advance. A projection's subscription has no tries. A failed command is a try like a failed call; a refused advance
is not. *Run again* makes the calls with no transaction, then sends the commands and takes the entry off the list in
one. `DatabaseUnreachableError`, the pool giving no connection, is an outage on the Postgres profile.

## Amendment (2027-01-01): a capture the bank declines is recorded, not set aside

A capture Stripe answers with `card_declined`, `charge_expired_for_capture` or `capture_charge_authorization_expired`
is no longer a failure: the payments port answers it as `declined`, and the processor asks for the refusal to be
recorded, which leaves the order unpaid (`docs/ORDERING-PLAN.md`, *R2 on capture*). Every other refused capture
still fails and is set aside, as above. A release that finds its hold already gone writes a span, `hold already
gone`, and is done.
