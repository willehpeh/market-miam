# Refunds, disputes and loose ends: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 1, slice a, points here until it lands, then the code and its specs
hold what stays.

`RecordPaymentRefunded`, `RecordRefundFailed`, `RecordPaymentDisputed`, `RecordDisputeWon` and `RecordDisputeLost` are
built in the package (ADR 0067's amendment of 2026-12-14) but unregistered, each command taking the payment, Stripe's
refund or dispute ID and an amount; `StripePayments.refund` throws; the payment commands are dated when the webhook
arrives; a refused onboarding link reads as a link.

## Sandbox facts (2026-12-15)

On the connected account, through a throwaway thin destination:

- A thin destination accepts `v1.refund.created`, `.updated` and `.failed`, `v1.charge.refunded`,
  `v1.charge.refund.updated`, and `v1.charge.dispute.created`, `.updated`, `.funds_withdrawn`, `.funds_reinstated`,
  `.closed`, `.won` and `.lost`; the last two aren't in Stripe's list of event types.
- Each names the refund (`re_…`) or the dispute (`du_…`) in `related_object` and the account in `context`, `data`
  null; neither names the payment. The refund and the dispute carry `payment_intent` and `amount`.
- A card refund answers `succeeded` at once, with `v1.refund.created`. A second refund of the payment under the same
  key answers the same refund; under another key, 400 `charge_already_refunded`.
- The failing test card's refund is created `succeeded` and fails about two minutes later
  (`expired_or_canceled_card`): `v1.refund.updated`, then `v1.refund.failed` two seconds after.
- The dispute test card opens a dispute seconds after capture: `created`, `funds_withdrawn`, `needs_response`.
  Evidence submitted, a won one sends `updated`, `under_review`, `funds_reinstated`, `closed`, `won`; a lost one
  `updated`, `under_review`, `closed`, `lost`. Both closed within seconds.

## Decisions (2026-12-15)

1. **A command carries what Stripe's event gives; the port is asked for the rest**, as `RecordPaymentTaken` reads
   `amountTaken`. Each command takes the account, the refund's or dispute's ID and the event's time. `Payments` learns
   `issuedRefund(accountId, refundId)`, an `IssuedRefund` (its payment, amount, and state: `pending`, `refunded`,
   `failed` or `cancelled`), and `raisedDispute(accountId, disputeId)`, a `RaisedDispute` (its payment, amount, and
   state: `open`, `won`, `lost` or `inquiryClosed`); the handlers find the order through `orderOf`. Rejected: the api
   reading the refund and dispatching today's commands, behaviour outside a use case; `orderOf` taking three kinds of
   ID, still needing the amount.
2. **`v1.refund.created` and `.updated` drive `RecordPaymentRefunded`**, recording a refund Stripe shows `refunded` or
   `failed`, which went through first, and nothing while `pending` or `cancelled`; **`v1.refund.failed` drives
   `RecordRefundFailed`**, recording once Stripe shows it `failed`; a failure arriving first is refused
   (`UnknownRefundError`) and Stripe retries. Rejected: `created` alone, losing a refund created pending; one
   `RecordRefund` matching Stripe's state, replacing two built use cases. `v1.charge.refunded` and
   `v1.charge.refund.updated` aren't subscribed.
3. **`v1.charge.dispute.funds_withdrawn` drives `RecordPaymentDisputed`; `v1.charge.dispute.closed` drives both
   `RecordDisputeWon` and `RecordDisputeLost`**, each recording only the state it names, so an inquiry closed records
   nothing, where `UnknownDisputeError` would have Stripe retry for days. Rejected: one `RecordDisputeClosed`,
   replacing two built use cases; the undocumented `v1.charge.dispute.won` and `.lost`.
4. **The contract holds both reads.** It refunds, then reads `issuedRefund`; a customer who `paysThenDisputes` has
   their dispute read through `raisedDispute`. `PaymentsUnderTest` finds a payment's refund (`refundOf(paymentId)`)
   and dispute (`disputeOf(paymentId)`), waiting for it in the sandbox. A refund's failure and a dispute's outcome are
   held on `FakeStripe` and `InMemoryPayments` only: the sandbox fails a refund two minutes later. Rejected: a
   contract for refunds only, or for neither, leaving the fake unheld.
5. **Every payment command is dated by the thin event's `created`**, when Stripe sent it, from the signed body: a
   webhook delivered late no longer lengthens the vendor's 10 minutes. `PlaceOrder`'s and `RecordPaymentTaken`'s
   `receivedAt` become `placedAt` and `takenAt`; the controller no longer takes `Clock`. Rejected: each object's own
   time, which Stripe gives under no common field and for some facts not at all; arrival time but for `PlaceOrder`.
6. **`refund` answers nothing.** A refund Stripe refuses, already refunded or disputed, ends the attempt, recorded
   on its trace through `StripeRefusal`, as capture and release do; 429, 5xx and no answer stay
   `PaymentsUnreachableError`. Rejected: answering the refund made, which a refused refund doesn't have, and which
   throwing would turn into processors retrying forever; answering it or nothing.

Defaults: `refund` refunds in full, under the key `refund-<pi>`; a refund's and a dispute's amount are Stripe's
`amount`; the commands' times are `refundedAt`, `failedAt`, `disputedAt`, `wonAt` and `lostAt`; `commandFor`
answers a list of commands for a type; a refund or dispute on a payment naming no order is answered 200 by
`PaymentWithoutOrderIdFilter`; a refused onboarding link throws `OnboardingLinkRefusedByStripeError`, answered 500,
as `DashboardLinkRefusedByStripeError` is.

## Specs

Use cases (`test/src/ordering`), on `InMemoryPayments`

1. `RecordPaymentRefunded` records a refund from its ID, its payment and amount as Stripe shows them
2. … records nothing while the refund is pending or cancelled
3. … records a refund already failed, which went through first
4. `RecordRefundFailed` records the failure once Stripe shows the refund failed
5. … records nothing while Stripe shows it refunded
6. `RecordPaymentDisputed` records a dispute from its ID, its payment and amount as Stripe shows them
7. `RecordDisputeWon` records only a dispute Stripe shows won, nothing while open, lost or an inquiry closed
8. `RecordDisputeLost` records only a dispute Stripe shows lost, nothing while open, won or an inquiry closed

The `Payments` contract (`test/src/ordering/payments.contract.ts`), on `InMemoryPayments`, `FakeStripe` and the sandbox

9. answers a refund issued as its payment, its amount, refunded
10. a payment refunded stays refunded when refunded again, the refund not throwing
11. answers a dispute raised as its payment, its amount, open

`StripePayments` on `FakeStripe` (`stripe-payments.spec.ts`)

12. records a refund Stripe refuses on its trace, with Stripe's answer
13. leaves a payment unrefunded when Stripe answers 500, 503 or 429
14. reads Stripe's refund statuses as their states: `failed`; `pending` and `requires_action` as pending; `canceled`
    as cancelled
15. reads Stripe's dispute statuses as their states: won, lost, `warning_closed` as an inquiry closed, the rest open
16. throws on a refund or dispute Stripe has no record of on the account, which only a bug could name
17. leaves a refund or dispute unread when Stripe answers 500, 503 or 429

`StripePaymentAccounts` on `FakeStripe` (`stripe-payment-accounts.spec.ts`)

18. throws when Stripe refuses an onboarding link

`StripePayments` on the sandbox, what the port can't show (`stripe-payments.sandbox.ts`)

19. ends a second refund of a payment, under another key, without throwing

api, the wiring (`payment-recording.spec.ts`)

20. records a payment refunded from Stripe's thin `v1.refund.created`
21. … and from `v1.refund.updated`
22. records a refund failed from the thin `v1.refund.failed`
23. records a payment disputed from the thin `v1.charge.dispute.funds_withdrawn`
24. records a dispute won, and one lost, from the thin `v1.charge.dispute.closed`
25. dates a payment event by when Stripe sent it, not when it arrived

Preparation, in commits touching only fakes and spec setup: `FakeStripe` learns to refund, to fail a refund, to open
a dispute on a payment made with the dispute card, and to set a dispute's status, as the sandbox answered;
`InMemoryPayments` learns refunds and disputes, with the harness's `refundOf`, `disputeOf` and `paysThenDisputes`;
`ThinEvent` and `StripeEvents` the new types. Refactors: `placedAt` and `takenAt`. The boot specs' list of event
types grows with the green that adds the types. Then a wide refactor sweep.

## When it lands

Amend ADR 0067's refunds and disputes amendment with the events each is recorded from, ADR 0069's sandbox facts with
refunds and disputes, ADR 0076's list of event types, and `docs/ORDERING-PLAN.md`'s R2 and step 6 if they change.
Delete this file and slice a from item 1, renumbering the rest.
