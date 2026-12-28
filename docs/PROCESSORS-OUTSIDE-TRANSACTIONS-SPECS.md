# Outside calls no longer holding a database connection: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, urgent item 5). Grilled 2026-12-28, and its central
decision reversed the same day after a review. **The branch `claude/peaceful-turing-pm3baa` holds the first design,
built and green, not landed; the design below replaces part of it.**

## Where the work stands

Built on the branch, all checks passing (1,618 use-case tests, 759 api, 232 container, 64 scenario, 38 sandbox):

- A processor's handler runs with no transaction, then its checkpoint advances in a short one. A projection is
  unchanged.
- `EventStoreCursor`, `ProjectionSubscription`, `ProcessorSubscription`, `SubscriptionTracing`; the registry holds
  projections and processors in two maps; `Tries` is one class, told of a failure, answering the entry to set aside.
- `processorContract` run by all fifteen processors' specs, and a tools' test requiring it.
- *Run again* handles with no transaction. `Processor` is its own interface, with JSDoc on `handle`.
- A draft ADR 0084 and amendments to ADRs 0036, 0037 and 0082, all describing the first design.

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

## Specs, proposed 2026-12-28, awaiting the owner's agreement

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

Order: delete the contract and its tools' test; spec 7 red; the subscription's new path with a temporary adapter so
the fifteen are converted one at a time under a green bar, the adapter deleted after the last; specs 3 to 6, 10, 13,
14; a wide refactor; ADR 0084 rewritten.

## To undo or rewrite on the branch

- ADR 0084 and the amendments to 0036, 0037 and 0082 describe the first design: rewrite at landing. ADR 0035, on a
  processor's exactly-once writes, then needs only a line on calls outside the transaction.
- `docs/EVENT-SOURCING-ARCHITECTURE.md` 7.2, the JSDoc on `Processor.handle`, the comment in `ports/checkpoint.ts`.
- `packages/event-sourcing/README.md` and `apps/api/src/app/event-sourcing/SUBSCRIPTIONS-FOLLOW-UPS.md` still name
  `PollingSubscription` and the union the branch removed.

## Smaller findings of the review, to weigh

- The tools' test matches `@CheckpointedProcessor('…')` by a quoted literal; a constant would be invisible.
- `FakeStripe`'s replay stores only successes, never expires, never answers 409.
- `InMemoryUnitOfWork` counts opens and rolls nothing back.
- `SubscriptionTracing.poll` takes the cursor only for its lag; `Tries.spentBy` reads as a query and counts.
