# Failed events: specs

Temporary: deleted when the last spec lands (`NEXT_BEHAVIOURS.md`, *One vendor's failing event no longer stopping every
vendor*). Grilled 2026-12-26.

A processor handles events in order and never moves past one that throws, so one vendor's failing event stops every
vendor's later ones. The outage of 2026-12-21 had that shape. The one known case, Stripe's `403 account_invalid` for
an account the platform has no access to, no longer throws (specs 1 to 6, landed 2026-12-26). What is left makes every
other failure safe: the event is set aside, an alarm sounds, and an operator runs it again or dismisses it.

## Decisions

1. **An event a processor can't handle is set aside, and the ones behind it go on.** Each capture, release, refund,
   email or account stands alone, so a later one doesn't need an earlier one. This reverses *freeze and alert*
   (`docs/archive/DEFERRED.md`): the event is kept, raises an alarm and can be run again, so nothing is lost in
   silence. Rejected: everything waiting, as today; setting aside the vendor's later events too, more to track for the
   same result.
2. **`FailedEvents`, a list of references**: the event stays in the log, and the entry names it by its position, so no
   customer detail is copied. Written in the transaction that moves the processor past the event. Rejected:
   `FailingEventQueue`, nothing taking the events out in order and nothing still trying them; `EventsSetAside`,
   without its reason; `UnhandledEvents`, read as *no handler for this type*.
3. **An outage waits, any other error counts as a try.** An outage is a failure that stops every vendor: no answer, a
   429, a 5xx, a refusal of the platform key, spent Brevo credits, the key store unreachable. It waits for as long as
   it lasts, so it repairs itself. An error nobody foresaw counts. A database outage needs no rule, the list being
   unwritable too. Rejected: the number of tries alone, an outage setting every event aside; trying the next event to
   tell the two apart, which runs events out of order.
4. **Set aside after 7 tries, about a minute** (1, 2, 4, 8, 16, then 30 s apart), counted in memory: a restart only
   begins the count again. Rejected: 5 tries, too short for an object Stripe doesn't find just after announcing it;
   10, two and a half minutes for every other vendor; a durable count.
5. **The health check answers 503 while the list isn't empty**, so Better Stack alerts without depending on Brevo; then
   the list on the admin dashboard. Known cost: a second failure raises no new alert while the first is listed.
   Rejected: an email, whose processor can be the one that failed.
6. **Repaired by hand from the dashboard, *Run again* or *Dismiss*.** *Dismiss* only takes the event off the list: a
   hold it leaves is still to be released. Rejected: running it again automatically, which could capture a Saturday's
   hold on Sunday, for a meal the customer had no code to collect.
7. **Processors only.** A projection fails through a bug, whose fix is a deploy, after which it goes on by itself; set
   aside, its view would stay wrong, since nothing in production can start a rebuild (`docs/ADMIN-PLAN.md`, slice 6).
   The health check reports a stuck one meanwhile. Rejected: both kinds with a *Rebuild* button now; both without it.
8. **`403 forbidden` on reading a vendor's account is that vendor's trouble, so it counts as a try.** Stripe's v2
   calls answer it for an account the platform has no access to (sandbox, 2026-12-26), and its message suggests the
   same for a permission the platform key lacks. On creating an account, which names none, it is still a refusal of
   the key, or a registration would be recorded as refused for good. Rejected: waiting, one vendor's account then
   stopping every vendor's checks.
9. **Running out of Brevo credits waits, like a refused key**: every email is refused until there are credits again, the
   next day on the free plan. Rejected: skipping each email, as today, every one lost, codes included, with no alert.
10. **Every 401 and 403 from Auth0 is a refusal of the platform key**, on the token request or on a call made with the
    token: vendors have no key there. Rejected: waiting only on `insufficient_scope`, against a 403 about one user,
    none being documented for the platform's kind of token.
11. **A token Auth0 refuses is kept, as today**: it carries the permissions it was issued with, so after giving one back
    in Auth0, restart the api, or it is refused until the token expires, up to a day. A refusal takes a change made by
    hand in Auth0, so it is rare. Rejected for now: forgetting the token at each refusal, a new one every 30 seconds
    while it lasts; the same at most every few minutes, one more rule.
12. **The vendors' `email` connection switched off in Auth0, `400 inexistent_connection`, is an ordinary refusal**, so
    each invitation is set aside: few, sent by hand, run again after the repair. Rejected: waiting, a rule for one code
    among many.
13. **A capture, release or refund Stripe refuses fails**, whatever the refusal, where today it is written on a trace
    and skipped: for a lost account or a valid hold refused (the plan's Q5), the vendor believes the order accepted
    and the customer waits for a code. Set aside, it raises the alarm, then *Run again* or *Dismiss*. Known cost: an
    alarm for a refusal Stripe's own notices already settle, a hold expired or cancelled just before its capture, a
    payment already refunded. Built with part 3, since a failure stops every vendor until then. Rejected: only the
    lost account failing, Q5's case silent until Stripe answers; skipping the harmless codes, a list resting on
    Stripe's wording; an alarm email, which depends on Brevo and can't be run again.
14. **`Outages`, a list of the error classes that are outages**, each module adding its own beside its adapter's
    wiring; the processor asks it of every failure it catches. A caught value has no type to send a message to, so the
    class is checked there, a third exception to `CLAUDE.md`'s rule beside the two that are catch sites too. A class
    left off counts as a try, which shows on the list. Rejected: the adapters reporting an outage through shared state,
    a guess that one lost permission undoes; ports answering *unreachable*, an answer a handler can drop, the event
    then lost; a base class, which Ordering's errors would extend to say whose service failed.
15. **A notice about an account the platform can no longer read is set aside like any failing event**, and dismissed by
    hand. Recording the loss as a fact, the storefront then closed to orders, is its own item (`NEXT_BEHAVIOURS.md`):
    Stripe's `403 forbidden` may also mean a key lacking a permission. Rejected: reading it as no account, silent.
16. **An entry names no vendor**: the list shown to the operator reads each event from the log, for its type and for
    its vendor when its metadata has one; a notice from Stripe or an operator's event has none. Rejected: the ID copied
    into the entry, a second place to erase; a vendor found per event type, a lookup that can fail in its turn.
17. ***Run again* runs in the operator's request, once**: the processor's handler on that one event, in one transaction
    with taking the entry off the list, so the operator sees it gone or listed with its new error. During an outage it
    fails with the outage's error and is pressed again later. It runs beside the processor's polling, each call
    carrying its idempotency key. Rejected: marking the entry for the processor to run, a third state and a dashboard
    to refresh; seven tries, the events behind it waiting again.
18. **No refusal by Brevo is skipped any more**: each fails, so the email is set aside, the alarm sounds and *Run again*
    sends it after the repair. A repeat Brevo has already sent still counts as sent. Skipping was ADR 0078's way to
    keep one bad address from stopping every email, which setting aside now does; it lost in silence every refusal
    nobody had foreseen. Built with part 3. Rejected: skipping all but the outages, the next unknown one lost;
    skipping only a refused address, a rule resting on the wording of one answer.
19. **The subscription counts its own tries**, through a `Tries` it is given: seven for a processor, unlimited for a
    projection, chosen where `Subscriptions` builds each. The count is of the event it is on, so a restart or a second
    instance begins again (decision 4).
20. **A refusal is the port's error, with Stripe's or Brevo's code**: `CaptureRefusedError`, `ReleaseRefusedError`,
    `RefundRefusedError` in Ordering, which the in-memory payments throw too, and `EmailRefusedByBrevoError`. The
    payments contract now refuses the capture of a released hold and the release of a taken payment, checked on
    Stripe's sandbox 2026-12-27. The `capture refused`, `release refused`, `refund refused` and `email refused` spans
    are gone: the handler's own error span and the list say it.
21. **The operator's routes**: `GET ops/events-set-aside`; `POST ops/events-set-aside/:processor/:position/run`,
    answering `{ outcome: 'handled' | 'failed' }`, since a run that fails again is recorded on the entry, its tries one
    more; `DELETE ops/events-set-aside/:processor/:position`, 204. Either answers 404 for an event not on the list
    (`EventNotSetAsideError`). Each leaves a span naming the processor, the position and the operator.
22. **The health check's three answers**: `stuck`, a processor or a projection failing more than five times in a row
    or silent for 15 minutes; `events-set-aside`, the list not empty; `ok`.
23. **The dashboard's section, *Events set aside***, above the invitation: each event's type, time, processor,
    position, vendor ID when it has one, error and tries, with *Dismiss* and *Run again*; the list is read again
    after either. Its wording is to check by hand.

An entry keeps the error's type and code, never its message, which can hold an address. Both actions are traced with
the operator who asked.

## Specs

All 25 are built, with the scenario: specs 1 to 6 landed 2026-12-26, specs 7 to 25 are on the branch, to land together.
The scenario, `failed-events.scenario.ts`: at one market, Rose's capture is set aside while Odile's order is paid, then
run again by the operator.

## When it lands

- A new ADR for decisions 1 to 7, 14, 16, 17 and 19; ADR 0060's rejected dead-letter queue and ADR 0066's deferral
  point at it.
- ADR 0078: no refusal by Brevo is skipped (decision 18). ADR 0069: the contract refuses a capture and a release
  (decision 20).
- `docs/ORDERING-PLAN.md`: a refused capture, release or refund is set aside (decision 13), in the four places that
  say it is recorded on its trace; Q5 stays, for the vendor's screen.
- `CLAUDE.md`: `Outages` as the third exception to the rule on `instanceof`.
- `docs/EVENT-SOURCING-ARCHITECTURE.md` 7.2, `docs/O11Y-PLAN.md` item 5, `docs/ADMIN-PLAN.md` slice 7 and
  `docs/archive/DEFERRED.md`: built, no longer decided.
- `NEXT_BEHAVIOURS.md`: the item deleted, the watchdog's and the projection's items no longer pointing here.
- Migration `0043_failed_events.sql` runs at the api's boot.
- The admin app deploys with the api: its new section calls routes the old api answers 404 to.

## Open

- **The key store's outage** is on the list only for development: in production the key store is the database, whose
  outage needs no rule (decision 3). The in-memory payments' and emails' unreachable errors are on no list in
  development, so an outage played there counts as tries.
- **An event handled, then a checkpoint conflict, after its tries were spent while the list couldn't be written**: the
  count is not cleared by the success. In Postgres the conflict rolls the entry back; in memory it stays.
- **A repaired refusal's fresh answer:** Stripe keeps a v1 call's first answer for 24 hours, errors included, so *Run
  again* within a day may get the same refusal back. In the
  sandbox `account_invalid` came back without its idempotency key, so it seems not to be kept; no repaired account was
  tried.
