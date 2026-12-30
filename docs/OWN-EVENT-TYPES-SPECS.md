# A subscription reads only its own event types: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, Important, *one event that can't be decrypted stopping
all 26 consumers*; Linear REA-30).

## Decided 2026-12-30

1. **The type filter goes in the query.** The read takes a consumer's event types and answers its events with the
   position it reached, so the checkpoint still advances over events of other types, which the health route relies on
   (`Progress.isBehind`). Rejected: decrypting only the asked types in the shredding store while still loading every
   row, which spares the database nothing and leaves encrypted events flowing through the cursor.
2. **An undecryptable event still stops the consumers of its own type**, at the read. Setting it aside by its
   processor is left out and held for a trigger (the backlog's *Held for a trigger · Event sourcing*; REA-130): the one
   failure it reaches is the tamper signal (ADR 0039), and a missing master key version is raised for a whole read.
3. **Two reads, each saying what it is for**: `page(eventTypes, after, limit)` for a subscription, answering an
   `EventPage` of `events` and `readTo`; `at(position)` for the lookup of one event. `loadFrom` is deleted once both
   have their callers. `limit` counts positions read, not events answered. Rejected: a second read beside `loadFrom`,
   which would live on only for `loadFrom(position - 1, 1)`; changing `loadFrom` in one step.
4. **`at` refuses a position that holds no event**, with `NoEventAtPositionError`. Rejected: answering `undefined`.

## Specs

Built inner layers first, the behaviour last: its green is the cursor moving to `page`.

The page read, rows of the `Events` contract (in-memory and Postgres):

1. A page answers only the events of the types asked for, in the log's order.
2. A page says how far it read, when the last event read is of another type.
3. A page of a log with nothing further answers no events and the position it was asked from.
4. A page reads at most `limit` positions: a matching event beyond them is left for the next page.

The shredding store:

5. A page decrypts the personal fields of its own events.
6. A page does not fail on an undecryptable event of a type it was not asked for.
7. A page of the undecryptable event's own type still fails, with `PersonalDataAuthenticationError`. A pin: REA-130
   changes it.

The behaviour:

8. A subscription keeps handling its own events when the log holds an event of another type that cannot be decrypted,
   while the subscription of that type fails.

The single lookup:

9. `at` answers the event stored at a position.
10. `at` refuses a position that holds no event, with `NoEventAtPositionError`.
11. Through the shredding store, `at` decrypts the event.

Then, under a green bar: the lookups in `events-set-aside.ts` and the test helper move off `loadFrom`; `loadFrom` is
deleted from the port, its stores and its contract.

Already pinned, so not a spec here: the checkpoint advancing past an event of another type
(`subscriptions.contract.spec.ts`, *advances the checkpoint past a non-matching event*).

## To confirm with the owner

- The subscriptions' contract row *gives a handled event between two such runs its own checkpoint advance* expected
  three advances: the run of other events before the handled one, the event, the run after. A page does not say where
  each run ends, so the cursor now advances twice: to the event, inside its handling, then to where the page read. The
  row's expectation was changed from `[runBefore, wanted, runAfter]` to `[wanted, runAfter]`, provisionally. What is
  lost: when the handled event fails, the checkpoint stays before the run that precedes it, so that run is read again
  and counts in the lag until the event passes. Keeping the three advances would need the page to answer the position
  before each event.
- The cursor reads pages until one reads nothing further, so a poll that found events makes one more read than before,
  which answers nothing. An idle poll still makes one. The alternative is a page that says whether it was full.
