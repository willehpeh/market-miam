# Typed pokes: specs

Temporary: deleted when typed pokes land (`NEXT_BEHAVIOURS.md`, *Code quality*, item 12). Grilled 2026-12-23.
Nothing is built but its pin, the live-rebuild scenario below.

## Why

Every recorded event wakes every subscription, about 24 of them, whether or not the event is theirs. Each one
measures its lag (2 statements), looks for events (2) and advances its checkpoint in a transaction of its own (3),
handled or not, having loaded and decrypted the event first: about 168 statements and 24 checkpoint rows rewritten
an event (`polling.subscription.ts`, `subscriptions.ts`, migration `0002`). An order is at least four events. Counted
from the code on 2026-12-23, not measured: at the plan's 20 orders an hour per stall, six to seven times what the
three polls cost together. Nothing is wrong today, with no live orders; it is the ceiling ordering would meet first.

## Decisions

1. **A poke says which event type was appended, and wakes only the subscriptions that handle it.** The others run
   nothing for that event: no load, no decryption, no transaction. About 14 to 21 statements an event handled by two
   or three subscriptions. Rejected: each subscription loading only its own types and writing its checkpoint only
   when it handles, which needs a position kept in memory, changes what a checkpoint means and puts the live
   rebuild on new reasoning; one reader handing events to subscriptions, two modes and a hand-over to get right in
   the core of the event store; the views updated inside the command's transaction, their work under the lock that
   serializes appends, one context's command writing another's view, the processors left as they are; an outbox
   written at append, the append knowing its subscribers, a backfill for each new one. The last two are worth
   another look if the views' lag or dead-lettering becomes the need.
2. **The notification carries the row's `event_type` and nothing else.** Postgres delivers identical notifications
   of one transaction once (its documentation; spec 5 pins it), so events of one type appended together poke once,
   and an append of three types pokes three times. Rejected: the type with the position, every notification then
   unique and nothing merged; the transaction's types in one notification, a per-statement trigger gathering them.
3. **A poke naming no type wakes everyone**: the reconnect's catch-up, the start, and an empty notification, so
   the migration and the code deploy in either order.
4. **A run of events a subscription does not handle is passed in one checkpoint advance**, up to the last event it
   read, never to a position it has not read; an event it handles keeps its own transaction. The checkpoint still
   means everything up to here is dealt with, and every poll still re-reads it from Postgres: nothing is kept in
   memory, so the reset that fences a live rebuild (ADR 0036) works as it does today. Rejected: a transaction per
   unhandled event, the same statements only moved to the tick; asking Postgres for the subscription's own types,
   for later, with decrypting after the type is checked: the type is a plain column, and all 24 decrypt each event
   today only because the store decrypts a batch before the subscription looks at it.
5. **A missed notification delays an event and cannot lose one**: a poke decides when a subscription looks, the
   log and its checkpoint what it finds. One is missed only while the listening connection is down, and the
   reconnect then wakes everyone. What is lost is today's quick rescue by the next append of any type.
6. **A tick every minute reads, in one statement, the log's head and every stored checkpoint, and wakes the
   subscriptions behind the head.** A quiet tick costs that one statement. Rejected: remembering in memory how far
   each subscription read, a projection left half rebuilt by an instance that died then staying so until an event
   of its type arrived; five minutes as today, half the ten minutes a vendor has to answer when the processor
   that emails them is the one left waiting; a short backstop for subscriptions labelled urgent, a judgement per
   subscription that is silent when wrong, the order list's projection as urgent as the email.
7. **Every fifth tick wakes everyone**, so each subscription completes a poll at least every five minutes and the
   health route's rule, a processor silent for fifteen minutes is dead, stays with its specs. Rejected for now, a
   change of its own later: judging by what the tick sees, a subscription at the head healthy and one behind for
   fifteen minutes dead, which rewrites the route and its specs; a threshold of hours.
8. **The lag measurement stays on every poll**, two of a woken poll's seven statements, its spec unchanged.
   Rejected for now: lag from the tick's read; none.
9. **Built test-first on its branch**, one red at a time, the existing suites run at each step as the net.
   Rejected: a spike rebuilt test-first after; a spike kept, its specs describing the code and not driving it.
10. **Names, to question**: the code calls a wake-up a poke. `Poke` for what a schedule emits, in three kinds
    chosen where it is made: for a type, for whoever is behind, for everyone. The read of every stored checkpoint
    has no name yet. The in-memory profile's backstop, one second for the tests, keeps its own length.

## The pin already in place

`apps/api/src/app/market-days/catalogue-rebuild-live.scenario.ts`: two api instances polling live on one Postgres,
the catalogue rebuilt five times on one while 300 dishes are added on the other; both end listing every dish once,
in order. No test rebuilt a projection under live polling before it. It passed six runs as written and failed three
of three with the checkpoint's compare-and-set removed. It runs with the scenarios, nightly and by hand:

```sh
cd apps/api && TEST_POSTGRES_URL=postgres://postgres@localhost:5433/lifecycle_test \
  npx vitest run --config vitest.scenario.config.mts src/app/market-days/catalogue-rebuild-live.scenario.ts
```

## Specs

Innermost first.

A subscription's poll, the contract in `test`, in memory and on Postgres:

1. A run of events its handler does not subscribe to is passed in one checkpoint advance, up to the last event
   read: a spy, the requirement being the number of advances.
2. A handled event between two runs keeps its own advance, in its handler's transaction: three advances for run,
   event, run.

The stored checkpoints read together, a new read with its contract in `test`:

3. One read answers every subscription's stored position.

The notifications from Postgres, container specs in `test`:

4. A notification carries the type of the event appended.
5. Events of one type appended together notify once. May pass early.
6. After a reconnect, the poke is for everyone.

The schedule, in the api:

7. A tick every minute.
8. The first tick, and every fifth after it, is for everyone.

The subscriptions, in the api:

9. An appended event wakes only the subscriptions that handle its type.
10. A poke that names no type wakes everyone.
11. On a tick, only subscriptions whose checkpoint is behind the head are woken; a quiet tick reads once and wakes
    nobody.
12. A tick resumes a projection whose checkpoint was reset with no new event after it.
13. In development, on the in-memory store, an append wakes by type in the same way.

Kept passing unchanged, as the net: the health specs; the lag measurement's spec; the subscription contract's
existing rows; the container specs for a handler and its checkpoint committing together; every scenario, the live
rebuild included.

## Before it lands

Not a spec: the statements per event counted on the throwaway Postgres, before and after, so that the saving is a
measurement. Then the owner's word.

## When it lands

- ADR 0015 and ADR 0030 amended: who a poke wakes, the run passed in one advance, the tick and what it reads.
- `docs/ORDERING-PLAN.md`, the 500-vendor table's row on the subscriptions.
- `NEXT_BEHAVIOURS.md`: the *Deferred* lines this item left for later kept, this file and item 12 deleted.
