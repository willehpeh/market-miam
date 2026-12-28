# Outside calls no longer holding a database connection: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, urgent item 5). Grilled 2026-12-28, its central
decision reversed the same day after a review, then built that day on the branch `claude/peaceful-turing-pm3baa`.
**All fourteen specs are built and green; nothing is on `main`.** ADR 0084 holds the design.

## Where the work stands

Built on the branch: `process(event): Promise<Command[]>` on all fifteen processors, the subscription's two phases,
`WithdrawHeldOrders`, `DatabaseUnreachableError` as an outage on Postgres, *Run again* on the same path, the
processor contract and its tools' test deleted, the documents rewritten. Left: the landing.

## Decided while building

- **The commands are sent before the checkpoint advances**, in the one transaction. An advance made first loses an
  event in the in-memory profile when its command fails, since nothing there rolls back. A stale instance's command
  can so fail before its advance is refused: one false try, as on `main`.
- **The lineage is continued by the subscription**, around the calls and the commands; `ContinuedLineageHandler` is
  deleted.
- **A refused advance marks no failure on the handle span**, as on `main`.
- **The command gateway is required on `ProcessorSubscription`**; the `test` project's helper passes a fake with no
  handlers. A refusing default was built, then deleted on the owner's word.
- **A query outside a transaction takes its own connection**, where it went through the pool's `query`, so that "no
  connection" is told apart from a query failing once running.
- **The Postgres module adds the outage where it is built**, not at its start, so its graph spec needs no database.
- **`Subscriber`** (`eventTypes()`) is what the registry and a poke know of a projection or a processor.

## Fixed after the second review, 2026-12-28

- **A lone query's connection has its error listened for.** Without it, a connection lost mid-query stopped the api:
  reproduced by the review on Postgres, and checked there again after the fix.
- **One name per processor**: `Tries` no longer holds it, and the subscription's is required, so an event is set
  aside and taken off the list under the same name.
- **Pins added**: the broken connection given back as broken; the lineage of a processor's commands, on a poll and on
  a run again (`test`, `lineage.spec.ts`); the registry handing over its unit of work; a later command's failure
  undoing an earlier command's writes, on Postgres; the concurrent spec recording in a stream per instance, so that
  only the checkpoint decides.
- **Renamed on the owner's word**: a payment account's request is delivered (`deliver()`), no longer sent, and
  builds its failure command itself; `RegistrationFailures` is deleted. `observedBy` is kept.
- **Left open, to the backlog (item 25)**: any failed advance is treated as another instance's, not only a conflict.

## Why the first design is not landed

It accepted that a processor's writes may happen twice, on the belief that every repeat is harmless because the
aggregates ignore one. A review showed that holds only for a repeat in order. During a deploy both instances read the
same batch; one can stall and apply an event after the other has handled later ones, and the guards test state, not
order. Reproduced: `forwards-market-day-closures` (closed, reopened, the stale close applied again: the book stays
closed by hand, and at the day's end paid orders are forfeited and refunded); `checks-payment-accounts` (a stale
reading records the account disabled, and the vendor's waiting orders are withdrawn). On `main` this cannot happen:
the loser of the checkpoint's compare-and-set has its writes rolled back.

## Decisions

1. **A processor's outside calls run with no transaction; its writes commit with its checkpoint, in one short
   transaction** (decided 2026-12-28, replacing "a write may happen twice"). The checkpoint's compare-and-set fences
   the writes again, as on `main`; only the calls can repeat, and they carry idempotency keys. So a processor answers
   what is to be committed, and its subscription commits it with the advance. Rejected: accepting repeated writes,
   unsafe out of order; a Postgres advisory lock so one instance handles at a time, a lock and not a fence, the stale
   write still possible when the lock's connection drops; ordered guards in each aggregate, untested and to be
   remembered for ever; a pool of the subscriptions' own; an outbox.
2. **Projection and processor share only the reading of the log from a checkpoint** (`EventStoreCursor`); each has
   its own subscription, and the registry holds them apart. Built; stands.
3. **`Tries` is told of a failure and answers the entry to set aside, or nothing.** Built; stands.
4. **An email is not sent twice on a repeat**: each carries an idempotency key at Brevo (ADR 0078).
5. ***Run again* makes its call with no transaction**; under decision 1 its writes commit with the entry's removal.

## Settled by grilling, 2026-12-28

6. **A processor answers a list of commands**: `process(event): Promise<Command[]>`, empty for one that only calls.
   Its subscription sends them and advances the checkpoint in one transaction. A failure in the commands counts as a
   try; a checkpoint lost to another instance does not, told apart by where it happens, not by a class. The event's
   lineage and the handling span cover both phases, so the lineage wrapper's work moves into the processor's
   subscription. Rejected: answering a function to run at commit, opaque, a call could hide in it; a command gateway
   that defers while a processor handles, the code saying "execute" and not executing.
7. **The method is `process`**; a projection keeps `handle`. `Processor` no longer extends `EventHandler`, so a
   processor cannot be passed where a plain handler is expected and lose its commands. The three processors using
   the `EventHandlers` helper need its like answering commands. Rejected: `handle` with a new return type; `react`;
   `commandsFor`, which hides the calls.
8. **The processor contract and its tools' test are deleted.** Writes are fenced, so "processed twice, nothing new"
   protects nothing. Repeated calls are proved where the keys are made: the payments contract's three "again" rows
   (run on Stripe's sandbox), Brevo's adapter specs, the vendor accounts' contract. The JSDoc on `process` says its
   calls may be made more than once and what it answers is committed once.
9. **"No connection from the pool" is an outage.** `PostgresUnitOfWork` throws `DatabaseUnreachableError` at its two
   entry points; the Postgres persistence module adds it to `Outages`. As on `main`, where the connection was taken
   before the handler. A query failing once running stays an ordinary failure. Rejected: letting it spend tries.
10. **`withdraws-held-orders` answers a new command, `WithdrawHeldOrders`. `erases-vendors` answers nothing**: its
    key writes were never in a transaction, and its subdomain removal moves beside them, safe to repeat since an
    erased vendor never registers again. `checks-payment-accounts`' reading answers what its callback answers;
    `creates-payment-accounts`' request answers the failure command, `RegistrationFailures` building it.
11. **The calls stay unfenced, as on `main`**: a stalled instance can still make its call late, for example open an
    Auth0 account for a vendor erased meanwhile. Not fixed here; to the backlog with ADR 0084.

## Specs, agreed and built 2026-12-28

The in-memory event store has no transactions, so a rollback is shown only on Postgres; the use-case specs show
where things run.

Subscription (`test`):

1. `process` runs with no transaction open (exists for `handle`; carried over).
2. The commands a processor answers are sent inside the transaction that advances its checkpoint.
3. A command that fails at the commit counts as a try, and the event is set aside on the seventh.
4. A checkpoint lost to another instance at the commit is not a try, however many times, and sets nothing aside.
5. An event set aside is written with its advance, in one transaction (no test pins it today).
6. The commands a processor answers continue its event's lineage.

On Postgres (container):

7. The stale write, the first red: a processor's command is rolled back when another instance has moved its
   checkpoint, though its call was made.
8. A commit that succeeds records the command's events and the advance together
   (`transactional-processor.container.spec.ts` goes back to this).
9. A handler waiting on an outside service holds no connection (exists).
10. The unit of work throws `DatabaseUnreachableError` when the pool gives no connection.

Processors:

11. `WithdrawHeldOrders`, with its use-case spec; the processor answers it.
12. Each of the fifteen converted to `process`, their existing specs the guard.

Api:

13. The Postgres profile's outages include `DatabaseUnreachableError`.
14. *Run again* makes the call with no transaction, then sends the commands and takes the entry off in one.

## Smaller findings of the review, to weigh

- The tools' test matches `@CheckpointedProcessor('…')` by a quoted literal; a constant would be invisible.
- `FakeStripe`'s replay stores only successes, never expires, never answers 409.
- `InMemoryUnitOfWork` counts opens and rolls nothing back.
- `SubscriptionTracing.poll` takes the cursor only for its lag; `Tries.spentBy` reads as a query and counts.
