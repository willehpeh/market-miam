# Release: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 1, slice a, points here until it lands, then the code and its specs
hold what stays.

`ReleasesHolds` calls `Payments.release` on an order refused, cancelled, expired, not placed, withdrawn or refused by
closing, and `RecordHoldReleased` records `HoldReleased`, but `StripePayments.release` throws until now and the
payments webhook takes only `v1.checkout.session.completed` and `v1.payment_intent.succeeded`. As with capture,
`ReleasesHolds` isn't registered until item 3: until then the webhook records the holds Stripe lets expire or the
vendor releases.

## Decisions (2026-12-15)

- **A release Stripe refuses ends the attempt, as a refused capture does.** In this session's sandbox, cancelling a
  held payment answers 200, and 200 again under the same key; under another key, a hold already released or captured
  answers 400 `payment_intent_unexpected_state`. `release` resolves on any 4xx `StripeApi` doesn't already handle,
  recording it on its trace through `StripeRefusal`; 429, 5xx and no answer stay `PaymentsUnreachableError`, tried
  again. The thin `v1.payment_intent.canceled` names the connected account in `context`, as `succeeded` does; added
  to `PAYMENT_EVENT_TYPES`, the api sets it on the destination at boot (ADR 0076).
- **A payment event naming no order is answered 200, recording nothing**, the payment's ID on a span named for
  alerting, through a `@Catch` filter on `PaymentWithoutOrderIdError`, for every payment event. Production's sandbox
  holds payments from before payments carried their order; each one expiring or captured by hand would otherwise fail
  the webhook for days. Rejected: answering 500, which Stripe delivers again for days and which hides the failures
  that matter; "no order" as an outcome of `orderOf`, changing the port and every handler for old test payments.
- **The `Payments` contract sees a release through `capture` and `amountTaken`**: a released hold is never taken,
  and a payment taken stays taken when asked to release it. `InMemoryPayments` learns that a released hold can't be
  captured, as Stripe refuses it. Rejected: a read of a hold's state only the contract would use; no contract spec,
  leaving the fakes unheld to Stripe's behaviour.
- **Defaults**: no `cancellation_reason`, which Stripe uses for reporting only; the release's idempotency key built
  from the payment's ID; `HoldReleased`'s time is when the webhook arrives, until slice d moves it to Stripe's event
  time. `RecordHoldReleased` needs no change.

## Specs

The `Payments` contract (`test/src/ordering/payments.contract.ts`), on `InMemoryPayments`, `StripePayments` on
`FakeStripe` and the sandbox

1. a hold released can't be taken: captured afterwards, it shows nothing taken
2. a payment taken stays taken when asked to release it, the release not throwing

`StripePayments` on `FakeStripe` (`apps/api/src/app/ordering/stripe/stripe-payments.spec.ts`)

3. records a release Stripe refuses on its trace, with Stripe's answer
4. leaves a hold held when Stripe answers 500, 503 or 429, for it to be tried again

`StripePayments` on the sandbox, what the port can't show (`stripe-payments.sandbox.ts`)

5. releases a hold already released, under another key, without throwing, as Stripe's 7-day expiry or the vendor
   leaves it

api, the wiring (`payment-recording.spec.ts`)

6. records a hold released from Stripe's thin `v1.payment_intent.canceled`, on an order awaiting an answer
7. answers 200 to a payment event naming no order, recording nothing, the payment's ID on its trace

`FakeStripe` learns to cancel a held payment, and to refuse cancelling one already cancelled or captured, as the
sandbox answered, in a preparation commit. Then a wide refactor sweep.

## When it lands

Reword `docs/ORDERING-PLAN.md`'s R2 if release changes what it says, and ADR 0076's list of event types if it names
them. Delete this file and slice a from item 1, renumbering the rest.
