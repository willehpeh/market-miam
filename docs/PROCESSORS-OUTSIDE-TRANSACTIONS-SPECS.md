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

## Open, to grill before building

- **What a processor answers.** Discussed, never settled: a list of commands; or a small object in two forms,
  commands by default and arbitrary work for the two processors that write without a command (`erases-vendors`: key
  store and subdomain registry; `withdraws-held-orders`: saves order books itself). A command for the withdrawals
  was the recommendation; `erases-vendors`' writes are repeatable by nature and could stay outside.
- **The method's name.** `process(event)` was agreed while a list of commands was the design; `handle` stays the
  projection's.
- **The processor contract's fate.** With writes fenced it proves little: keep it for the calls, shrink it, or
  delete it with its tools' test.
- **Database connection failures and tries.** A handler's own read now takes a connection outside any transaction;
  a pool timeout there counts as a try, and seven would set a healthy event aside. Add them to `Outages`, or say why
  not.

## Specs still owed, whatever the answers

- The stale write, as a red: two subscriptions on one checkpoint, the slower one's write refused when the other has
  moved on. On Postgres too (`transactional-processor.container.spec.ts`, whose rewrite on the branch pins the
  opposite and goes back).
- Setting an event aside with its advance in one transaction: no test pins it (a review mutation survived).
- A checkpoint conflict after a successful call: the poll yields and nothing is written.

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
