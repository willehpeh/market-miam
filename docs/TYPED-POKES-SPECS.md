# Typed pokes: specs

Temporary: deleted when typed pokes land (`NEXT_BEHAVIOURS.md`, *Code quality*, item 12). Grilled 2026-12-23.
Built on the branch `claude/dreamy-euler-k7zsh7`, not landed: *Found while building* and *Measured* below are
for the owner before the word to land.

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

## Found while building

For the owner, none of it in the decisions:

- **A tick whose read of the stored checkpoints fails is for everyone.** Built as the cautious default, test-first:
  every subscription then polls and fails as on today's backstop, so the health route still sees an unreachable
  store. The other choice: skip that tick, the health route then blind to the outage for up to five minutes.
- **A run's advance has no transaction of its own**: one statement where a transaction was three. A handled event
  keeps its handler's transaction.
- **The ticks are shared among the subscriptions, the leading poke is each one's own.** One read a tick needs one
  timer; a failed poll's retry still polls at once on its fresh leading poke, as it did.
- **A subscription that does not handle an event's type passes it at the next tick**, not when it is recorded: in a
  minute with events, every such subscription polls once, about 5 statements each, whatever the number of events.
- **Order built**: 1, 2, 3, 6, 4, a notification naming no type (decision 3), 5, 8 with 7 pinned inside it, the
  failed read, 9, 10, 13, 11, 12, then the Postgres profile's wiring. Pins, passing as written and shown red by
  breaking the code: 2, 5, 7, 10, 11's first half, 12.
- **Spies, where the requirement is a number of calls**: `SpyCheckpoint` for specs 1 and 2, `SpyCheckpoints` for
  spec 11's one read a tick.
- **Checked after the specs**, on the owner's question of confidence. The live-rebuild pin fails 2 runs of 3 on the
  new code with the checkpoint's compare-and-set removed, where it failed 3 of 3 before: typed pokes leave fewer
  polls to collide. Stryker on the files touched asked for four rows, now in `test`: an idle poll leaves the
  checkpoint alone, `Poke`'s three kinds, the in-memory store's poke per type, a notification's type on the stub
  client. `catalogue-left-half-rebuilt.scenario.ts`, a real minute long, pins the Postgres profile's wiring and a
  tick's rescue end to end.
- **Names chosen, to question**: `Poke.forType`, `Poke.forEveryone`, `Poke.forThoseBehind`, `poke.wakes(name,
  handler)`; `Checkpoints` for the port that reads every stored checkpoint, `progress()` its one read, `Progress`
  what it answers, `progress.isBehind(name)`; `PollSchedule.pokedWithTicks`; migration `0041_events_notify_type`.

## Measured

On the throwaway Postgres, 2026-12-23, `log_statement = 'all'`: one api instance on the production graph without
Ordering, 10 subscriptions, 20 dishes added one at a time, each one event handled by one subscription.

| | `main` | the branch |
|---|---|---|
| statements while the dishes are added | 1550 | 281 |
| of which the commands' own, 6 a dish | 120 | 120 |
| the subscriptions', an event | 71.5 | 8 |
| the two ticks after | 0 | 56: 2 reads, and 9 subscriptions passing the run of 20 in one advance each |

So 7 statements a subscription an event before, as counted from the code; 8 an event after for the one that
handles it, and about 6 a subscription once a minute for the others.

The whole app, 2026-12-24: `market-day.scenario.ts` on `AppModule`, its 24 subscriptions, three stalls and seven
orders through answer, payment, refund and expiry, 87 events, then 65 s for a tick to pass.

| | `main` | the branch |
|---|---|---|
| every statement | 12,486 | 2,405 |
| an event, all included | 143.5 | 27.6 |
| polls that load events | 1,149 | 140 |
| checkpoint rows written | 2,112 | 235 |
| reads of every stored checkpoint | 0 | 1 |

Sixty orders, 2026-12-24, a throwaway run on the scenario's helpers: the same three stalls, one order every two
seconds, each accepted and paid, three events an order, then 65 s for a tick. Counted from the first order on.

| | `main` | the branch |
|---|---|---|
| every statement | 36,840 | 9,171 |
| an order, all included | 614 | 153 |
| polls that load events | 4,320 | 678 |
| checkpoint rows written | 4,320 | 990 |
| reads of every stored checkpoint | 0 | 3 |

On `main` 4,320 is 180 events times 24 subscriptions, exactly. Thirty orders a minute is the plan's pace for
ninety stalls, not three: at three stalls' real pace, an order a minute, each order would carry a tick's
catch-up of its own, about 6 statements for each subscription that does not handle it. Arithmetic, not measured.

Statements counted, not time: it says nothing of latency on Render's 0.1 CPU, which this container cannot stand
in for.

## Before it lands

The owner's word.

## When it lands

- ADR 0015 and ADR 0030 amended: who a poke wakes, the run passed in one advance, the tick and what it reads.
- `docs/ORDERING-PLAN.md`, the 500-vendor table's row on the subscriptions.
- `NEXT_BEHAVIOURS.md`: the *Deferred* lines this item left for later kept, this file and item 12 deleted.
