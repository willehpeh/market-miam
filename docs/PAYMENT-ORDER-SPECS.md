# A payment's order: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 1, slice a, points here until it lands, then the code and its specs
hold what stays.

Every payment webhook, from capture to disputes, finds its order through `Payments.orderOf`, which `StripePayments`
doesn't answer yet. The Checkout Session carries the order's IDs in its metadata, but Stripe doesn't copy a
session's metadata to its PaymentIntent, so the payment carries none.

## Decisions (2026-12-14)

- **The PaymentIntent carries only what `orderOf` reads**: `orderId`, `vendorId`, `marketId` and `date`, set at
  checkout through `payment_intent_data[metadata]`. The session keeps its own six fields as now.
- **`orderOf` throws an error of its own for each payment it can't read an order from**: `PaymentNotFoundAtStripeError`
  for one Stripe has no record of on the account, with its status, and `PaymentWithoutOrderIdError` for one naming
  no order, as a hold placed before this slice does. What a webhook does with either is decided in slices b to e.
- **Rejected:** the session's six fields on the payment too, copying the customer's name onto a longer-lived object
  for no reader; `orderId` alone, the market day found on our side, which needs a read model nothing has; falling
  back to the Checkout Session found by `payment_intent`, a second path and call for test holds that expire within
  a week; answering "no order" rather than throwing, which every caller of `orderOf` would have to handle.

## Specs

The `Payments` contract (`test/src/ordering/payments.contract.ts`), on `InMemoryPayments`, `StripePayments` on
`FakeStripe` and the sandbox

1. reads a held payment's order as the market day and order its checkout was started for

`StripePayments` on `FakeStripe` (`apps/api/src/app/ordering/stripe/stripe-payments.spec.ts`)

2. throws on a payment Stripe has no record of on the account, which only a bug could name
   (`PaymentNotFoundAtStripeError`)
3. throws on a payment naming no order, as a hold placed before this slice does (`PaymentWithoutOrderIdError`)

`StripePayments` on the sandbox, what the port can't show (`stripe-payments.sandbox.ts`)

4. puts on the payment only the order's ID and its market day, not the customer's name or the terms of sale

`FakeStripe` first learns to keep `payment_intent_data[metadata]` and answer `GET v1/payment_intents/:id`, in a
preparation commit. By hand, not a spec: whether the vendor's Express Dashboard shows a payment's metadata, on the
sandbox account. Then a wide refactor sweep.

## When it lands

Reword `docs/ORDERING-PLAN.md`'s R2 to say a payment carries its order's IDs. Delete this file and slice a from item 1.
