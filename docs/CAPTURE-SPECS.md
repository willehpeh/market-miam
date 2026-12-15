# Capture: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 1, slice a, points here until it lands, then the code and its specs
hold what stays.

`CapturesPayments` calls `Payments.capture` on `OrderAccepted`, and `RecordPaymentTaken` records `PaymentTaken`
with the customer's code, but `StripePayments.capture` throws until now and the payments webhook takes only
`v1.checkout.session.completed`. `CapturesPayments` is checkpointed: whatever `capture` throws, it tries again,
holding back every capture behind it.

## Decisions (2026-12-14)

- **A capture Stripe refuses ends the attempt.** `capture` resolves on any 4xx `StripeApi` doesn't already handle,
  recording the refusal and Stripe's answer on its trace; the outcome reaches us by webhook. A hold gone, released
  or expired, answers 400 `payment_intent_unexpected_state` and sends `payment_intent.canceled`, which slice b
  records as `HoldReleased`, leaving an accepted order unpaid; a hold already captured sends
  `payment_intent.succeeded`. 429, 5xx and no answer stay `PaymentsUnreachableError`, tried again. Whether a valid
  hold can be refused at capture, and what reports it, waits on Stripe support (plan, Q5); if it can, recording the
  refusal ourselves becomes an item of its own.
- **`RecordPaymentTaken` reads the amount through the port**: `Payments.amountTaken(accountId, paymentId)` answers
  an `Amount`, the PaymentIntent's `amount_received`, and `RecordPaymentTaken` names no amount, as `PlaceOrder`
  names only IDs. `amountTaken` throws `PaymentNotTakenError`, a port error in Ordering, unless the PaymentIntent
  reads `succeeded`, so a read made before Stripe shows the capture fails the webhook, which Stripe delivers again,
  rather than recording 0 € (ADR 0067: Stripe doesn't say a fetch after a thin event shows its change).
  `InMemoryPayments` answers a captured checkout's total and refuses a payment only held.
- **The payments event destination learns each event type by hand**, when its slice lands, in production's sandbox
  (Workbench, Event destinations); this session's sandbox gets it through `v2/core/event_destinations` for the
  check before building.
- **Defaults**: the capture's idempotency key is built from the payment's ID; `PaymentTaken`'s time is when the
  webhook arrives, as for `PlaceOrder`, until slice e moves both to Stripe's event time; the webhook answers 503
  to `PaymentNotTakenError`, through a `@Catch` filter, so Stripe delivers it again.
- **The webhook is wired here, ahead of item 3** (2026-12-15): the api registers `RecordPaymentTakenHandler` and
  `RandomCollectionCodes`, the code's random source, with a spec of its own. No route accepts an order yet and
  `CapturesPayments` isn't registered, so until item 3 every payment the webhook records is one a vendor captured
  by hand, recorded as `PaymentCapturedByHand`, which spec 10 asserts. Rejected: moving specs 10 and 11 to item 3,
  leaving a capture by hand unrecorded until then; accepting through `CommandGateway` in the spec, registering
  `AcceptOrderHandler` with no route.
- **Rejected:** recording a refused capture ourselves, `RecordCaptureRefused`, for a case not known to exist,
  repeating `HoldReleased` for a hold gone; throwing on a refusal until Stripe support answers, which stops every
  vendor's later captures; one port read answering the order and the amount, a second `orderOf`; the controller
  fetching the amount before dispatching, behaviour outside any use case; the destination kept in code, whose
  signing secret is shown once anyway, or changed through the API for production, a change to a live system made
  outside the repo.

## Specs

`RecordPaymentTaken` (`test/src/ordering/record-payment-taken/record-payment-taken.spec.ts`)

1. records an accepted order's payment with the customer's code and the amount Stripe says it took, the command
   naming no amount (replaces "records an accepted order's payment with the customer's code and the amount Stripe
   captured"; the rest of the spec moves in its green)
2. records nothing while Stripe doesn't yet show the payment taken, for its notice to come again
   (`PaymentNotTakenError`)

The `Payments` contract (`test/src/ordering/payments.contract.ts`), on `InMemoryPayments`, `StripePayments` on
`FakeStripe` and the sandbox

3. answers the amount taken from a captured payment as its checkout's total
4. refuses the amount taken of a payment only held (`PaymentNotTakenError`)

`StripePayments` on `FakeStripe` (`apps/api/src/app/ordering/stripe/stripe-payments.spec.ts`)

5. ends a capture Stripe refuses without throwing, so the captures behind it go on
6. records a capture Stripe refuses on its trace, with Stripe's answer (`registerSpanCapture`)
7. leaves a capture undone when Stripe answers 500, 503 or 429, for it to be tried again

`StripePayments` on the sandbox, what the port can't show (`stripe-payments.sandbox.ts`)

8. ends the capture of a hold already released without throwing
9. ends a second capture of a captured hold, under another key, without throwing, as a retry past the key's 24
   hours meets

api, the wiring

10. records a payment Stripe says it took, from its thin `v1.payment_intent.succeeded`, as captured by hand on an
    order awaiting an answer (`ThinEvent`, beside `order-placement.spec.ts`)
11. answers 503 while Stripe doesn't yet show the payment taken, for Stripe to deliver it again

Before spec 1, in this session's sandbox: the shape of a thin `v1.payment_intent.succeeded` delivered to an event
destination there, and that it names the connected account in `context`, as `v1.checkout.session.completed` does;
anything unforeseen goes back to the owner. `FakeStripe` learns captures, a PaymentIntent's status and
`amount_received`, and a refused capture, in preparation commits. Then a wide refactor sweep.

## When it lands

Add `v1.payment_intent.succeeded` to the payments event destination in production's sandbox, by hand, and to
NEXT_BEHAVIOURS.md's line on that destination under *Waiting on someone else*. Reword
`docs/ORDERING-PLAN.md`'s R2 (a refused capture needs no path of its own) and Q5 (a refusal ends the attempt,
recorded on its trace, until Stripe support answers). Delete this file and slice a from item 1.
