# 0084. A processor's calls run outside any transaction; its commands commit with its checkpoint

Date: 2026-12-28 · Status: Accepted

Builds on ADR 0015 (polling subscriptions), ADR 0036 (the checkpoint as a fencing token) and ADR 0082 (a failing
event set aside); amends ADR 0035 and ADR 0037 for processors, and ADR 0044 for the lineage.

## Context

A subscription ran each handler and its checkpoint's advance in one transaction. Eleven processors call Stripe, Brevo
or Auth0, so each held a database connection for the length of the call, on a pool of ten: a slow service could
leave requests without a connection. No rollback could undo such a call, so the transaction protected only the
writes beside it.

Those writes do need it. At each deploy the old and the new instance run side by side for minutes and both handle
the same events; the advance's compare-and-set, in the transaction of the writes, rolls the loser's writes back. A
first design ran the whole handler outside the transaction and asked every handler to be safe to repeat. A review
reproduced two processors recording a stale write that way, so it was withdrawn before it landed.

## Decision

- **A processor answers the commands to send**: `process(event): Promise<Command[]>`. It makes its outside calls
  inside `process`, with no transaction open, and writes through those commands only. The one exception is
  `erases-vendors`, below.
- **Its subscription sends those commands and advances the checkpoint in one transaction**, the commands first. An
  instance whose checkpoint another has moved is refused at the advance, and everything its commands recorded rolls
  back, as on the previous design. The commands go first because the in-memory profile rolls nothing back: an
  advance made first would lose an event whose command then fails.
- **A failure in `process` or in a command is a try** (ADR 0082). An advance that fails is never one, whatever its
  cause, told apart by where it fails, not by its class, and it marks no failure on the handle span: the poll fails
  and is retried, as before.
- **The calls may be made more than once; what the commands record is committed once.** Every call carries an
  idempotency key or is safe to repeat. The JSDoc on `process` says so, the one exception to the rule on comments.
- **Projection and processor share only the reading of the log from a checkpoint**, an `EventStoreCursor`. Each has
  its own subscription over one: a projection's owns the reset of a rebuild; a processor's owns the tries, the
  setting aside, the lineage its commands continue, and running an event again. `Processor` is not an
  `EventHandler`; the registry reads the kind once, where a consumer is built.
- ***Run again* follows the same path**: the calls with no transaction, then the commands and the entry's removal
  from the list in one.
- **No connection from the pool is an outage.** `PostgresUnitOfWork` throws `DatabaseUnreachableError` when the pool
  gives none, for a transaction or for a query outside one (the key store, on the pool itself, is not covered), and the Postgres profile adds it to the outages a
  processor waits out. A query that fails once running stays an ordinary failure.

## Consequences

- No call to an outside service holds a database connection.
- The calls stay unfenced, as they always were: an instance stalled in a call can still make it late, for example
  open an Auth0 account for a vendor erased meanwhile. Accepted (2027-01-01): it needs a deploy, a stall and a
  contrary event in the same seconds; a lease on the checkpoint would only narrow it, no outside service checking
  a token, and would pause each subscription at every deploy and could stop it for good. If the Auth0 case ever
  matters, the processor checks the vendor still exists just before its call.
- A stale instance can meet a failing command before its advance is refused: one false try and one error span, as
  before this decision. It cannot set the event aside, since that needs the advance too.
- `erases-vendors` answers no commands and writes in `process`, unfenced: its key shredding was never in a
  transaction, and its subdomain removal now runs beside it, both safe to repeat.
- An advance that always fails for a cause other than another instance, a database error at that statement, is
  retried without end and never set aside; the failed poll's span and the health route report it. Accepted
  (2027-01-01): a passing fault is rightly retried, a broken `checkpoints` table no code can set aside, and the one
  case a fix would help, an event poisoning its own transaction, needs a processor's command that swallows a
  database error, which none does.
- A processor that must write does so through a command, so `withdraws-held-orders` gained `WithdrawHeldOrders`.
- Stripe replays a call made again with its idempotency key for 24 hours and refuses it after; a repeat comes within
  seconds, a *Run again* may not (`NEXT_BEHAVIOURS.md`).

## Rejected

- **The whole handler outside the transaction, each handler safe to repeat, proved by a contract**: a stale repeat
  at a deploy overwrote newer state in two processors; "handled twice, nothing new" did not show it.
- **The checkpoint advanced before the commands**: refuses a stale instance earlier, but loses events in the
  in-memory profile.
- **A pool of the subscriptions' own**: needless once no call holds a connection.
- **A kind declared per processor**, the seven that only call running outside: eight would still hold a connection.
- **`process` answering a function to run in the transaction**: hides what is written; commands are already the
  way to write.
- **A strategy given to one subscription**: projections and processors still mixed behind it.
- **An outbox**: a table, a sender and a second retry system.
- **A lease on the checkpoint**, so two instances never handle one event: until repeated calls at deploys are seen
  to matter.

## Amendment (2026-12-31): a capture, a release and a refund are keyed by the try

"Every call carries an idempotency key or is safe to repeat" stands, and for three calls it is now the second. Stripe
keeps a v1 call's first answer under its key for 24 hours once the call has started, a refusal and a `500` included:
under a key fixed for the payment, a *Run again* after a repaired refusal got the old refusal back, and one 500 would
have stalled its processor for a day (sandbox and Stripe's documentation, 2026-12-30).

- A capture, a release and a refund go under a new key at each try, the payment's ID then a random part. They are
  safe by the payment's state: Stripe refuses a second capture, release or refund in full, one after the other and
  six at once, and nothing is done twice.
- A refusal that means *already done* is answered without an error: `charge_already_refunded` for a refund; for a
  capture or a release, `payment_intent_unexpected_state` whose body carries the payment as `succeeded` or
  `canceled`. Any other state stays a refusal.
- Who did it is not told: a payment captured, released or refunded in full outside the platform reads as done, where
  it was refused and set aside for the operator to dismiss.
- A checkout keeps the order's ID as its key, since Stripe would make a second page; an account's creation keeps the
  registration's. A refund in part, when one exists, keeps one key for the vendor's request: Stripe takes a second
  refund in part.
- Rejected: a new key only for *Run again*, which leaves the 500; the number of the try in the key, which needs a
  parameter through `Payments` and lets two instances share a key.
