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
- **The api sets its payments destination's events at boot** (2026-12-15), to the types its webhook takes, from
  one list. Workbench can't add a v1 event to a thin destination; Stripe's API can
  (`POST v2/core/event_destinations/:id`, `enabled_events`), with the secret key production already holds. The
  destination's ID is config, `STRIPE_PAYMENTS_EVENT_DESTINATION`, a `value` in `render.yaml` beside its signing
  secret: production's sandbox's is `ed_test_61Vuzx8GGlkwgBpJ216Vuz2pK5DPZcidKX9TrkPtA4FE`, changed with the live
  keys in slice f. The api never creates or deletes a destination. A port, `EventDestinations.setEvents`, has
  `StripeEventDestinations` and a fake for the test app and development. The update doesn't hold boot back: an
  `Injectable` on Nest's lifecycle hooks tries it with rxjs `retry` while Stripe is unreachable, waiting as
  `RetryBackoff` says, its delays injected as `CustomerDetailsSweep` takes its ticks, each failure on a span;
  shutdown stops it. A refusal (a wrong ID, a type Stripe doesn't know) is `StripeEventDestinations`' to record on
  its trace, resolving as a refused capture does, so the update tries again whatever throws and never tells one
  error from another by its class. Rejected:
  adding the type by hand, which Workbench can't; a script run by hand, which a deploy or a rollback doesn't
  follow; the ID found by the destination's URL, which the API answers `null` unless asked and the api doesn't
  know, or by its name, which anyone can change in Workbench; refusing to start, which a Stripe outage or a wrong
  ID turns into every deploy failing; starting and only recording the failure, which leaves a new type waiting for
  the next restart; `@nestjs/schedule`, which has no backoff.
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
  fetching the amount before dispatching, behaviour outside any use case; the destination created in code, whose
  signing secret Stripe shows once, at its creation.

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

The `EventDestinations` contract (`test/src/ordering/event-destinations.contract.ts`, or beside the port), on the
fake, `StripeEventDestinations` on `FakeStripe` and the sandbox, whose destination the contract makes and deletes

12. sets a destination's events to the types given

`StripeEventDestinations` on `FakeStripe`

13. leaves a destination's events unset when Stripe answers 500, 503 or 429, for them to be set again
14. records a refusal on its trace without throwing, as a wrong ID or a type Stripe doesn't know makes it

The boot update, on the fake port, its delays injected and its spans captured

15. sets the payments destination's events at boot
16. sets them once Stripe answers again, after it couldn't be reached
17. records each time Stripe couldn't be reached on its trace
18. stops trying at shutdown

api, the wiring

19. sets the payments destination's events to exactly the types the payments webhook takes

Before spec 1, in this session's sandbox: the shape of a thin `v1.payment_intent.succeeded` delivered to an event
destination there, and that it names the connected account in `context`, as `v1.checkout.session.completed` does;
anything unforeseen goes back to the owner. `FakeStripe` learns captures, a PaymentIntent's status and
`amount_received`, and a refused capture, in preparation commits. Then a wide refactor sweep.

## When it lands

Set `STRIPE_PAYMENTS_EVENT_DESTINATION` in `render.yaml`, and in development's config; say in NEXT_BEHAVIOURS.md's
line on the payments destination under *Waiting on someone else* that the api sets its events, and in slice f that
the live destination's ID replaces the sandbox's. Write an ADR: the api sets its destinations' events at boot. Correct ADR 0069: the nightly run's sandbox key is a
secret key, not a restricted one; the owner checks on deployment that the nightly run sets a destination's events. Reword
`docs/ORDERING-PLAN.md`'s R2 (a refused capture needs no path of its own) and Q5 (a refusal ends the attempt,
recorded on its trace, until Stripe support answers). Delete this file and slice a from item 1.
