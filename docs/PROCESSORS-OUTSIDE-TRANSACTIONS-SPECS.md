# Outside calls no longer holding a database connection: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, urgent item 5). Grilled 2026-12-28.

## Decisions

1. **A processor's handler runs with no transaction; the checkpoint then moves in a short one.** A projection keeps
   its handler and its checkpoint in one transaction. Rejected: a pool of the subscriptions' own, needless once no
   call holds a connection; a kind declared per processor, eight still holding theirs; an outbox, a table, a sender
   and a second retry system.
2. **A write may happen twice, so every processor's handler must be safe to repeat.** Twice when the api stops between
   the handler and the checkpoint, and at every deploy, where the old and the new instance both handle an event: the
   checkpoint's compare-and-set no longer rolls the loser's writes back. Its calls were never rolled back, so repeated
   calls at a deploy are today's behaviour. All eight processors that write are safe by their aggregates' guards
   (read 2026-12-28). Rejected: a processor answering its commands, or a `Recording`, for the subscription to commit
   with the checkpoint, exactly-once for writes that do not need it, at the price of all fifteen contracts; a lease
   on the checkpoint, until duplicates at deploys are seen to matter.
3. **An email is not sent twice on a repeat**: each carries an idempotency key at Brevo (ADR 0078). Corrected
   2026-12-28: this decision first accepted duplicates, on the wrong belief that Brevo had no key.
4. **A contract every processor's spec runs**: for each event type it handles, handled twice, the second does not
   throw and records nothing new. It fails for an event type with no example, and a tools' test refuses a processor
   whose spec does not run it. Rejected: eight tests by hand, blind to a new event type or processor.
5. **`Processor` is its own interface**, its `handle` saying in JSDoc that it runs outside any transaction and may
   run more than once: an exception to the rule on comments, a contract no name can carry.
6. **Projection and processor stop sharing a subscription.** They share only the reading of the log from a
   checkpoint. A reader holds that; a projection's subscription owns handling in one transaction and the rebuild; a
   processor's owns handling then checkpoint, the tries, setting aside and running again. The registry schedules
   what can poll and reports health, projections and processors held apart. `Tries.unlimited()` goes, and `Tries`
   is one class. Rejected: a strategy given to one subscription, the kinds still mixed behind it; an option.
7. **`process` and `Recording` were considered and dropped** with decision 2; `handle` stays the method of both.
9. **`Tries` is told of a failure and answers the entry to set aside, or nothing.** It counts and decides; the
   subscription owns the list of failed events and the transaction. Rejected: the subscription asking whether the
   tries are spent, then ordering the event set aside.
10. **The spec on Postgres that pinned a processor's write rolling back with its checkpoint is rewritten**, a reversal
    of a pinned behaviour under decision 2, not a repair.
8. ***Run again* follows the same rule**: the handler outside the transaction, then the entry taken off the list.

## Order

Refactor first, under a green bar, behaviour unchanged: (a) the reader out of `PollingSubscription`; (b) the two
subscriptions, `Tries` one class; (c) the registry's two collections, the rebuild and the run again in their
subscriptions. Then the specs.

## Specs

Subscription (`test`):

1. A processor's handler runs while no transaction is open; a projection's runs inside one, with its checkpoint.
2. A processor's checkpoint moves after its handler, in a transaction of its own; a handler that fails leaves it
   where it was.
3. A processor's event whose tries are spent is still set aside with its checkpoint's move, in one transaction.
4. A processor that loses the checkpoint to another instance after handling keeps what it wrote, and the poll yields
   as today.

Contract (`test`):

5. The contract, on one processor first: each event type handled twice, no throw, nothing new recorded; it fails
   when an event type has no example.
6. Each of the other fourteen processors runs it, its in-memory doubles taught a repeat where they refuse one.
7. A tools' test refuses a class marked `@CheckpointedProcessor` whose spec does not run the contract.

Api:

8. *Run again* runs the handler outside the transaction, then takes the entry off the list; a failure keeps the
   entry with one more try, as today.
9. On Postgres, a processor's handler that waits on an outside service holds no connection of the pool: a container
   spec counting the pool's busy connections while it waits (decided 2026-12-28, over a scenario timing requests).

At landing: an ADR (0084), ADR 0036 and 0082 amended, `docs/EVENT-SOURCING-ARCHITECTURE.md`, CLAUDE.md's rule that a
processor is safe to repeat.
