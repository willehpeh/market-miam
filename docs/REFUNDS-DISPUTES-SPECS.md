# Refunds and disputes recorded: specs agreed (temporary)

Grilled with the owner on 2026-12-14 for `NEXT_BEHAVIOURS.md`'s *Ordering* item 1. Delete this file when the item
lands, once its decisions are in the code, its specs and the ADR amendment listed below.

## Decisions

- **Every refund Stripe reports on a payment of ours is recorded**, the vendor's from the Express Dashboard and ours
  (`RefundsForfeitedOrders`, `RefundsPaymentsCapturedByHand`, later the erasure) alike: one `PaymentRefunded` per
  Stripe refund, once it succeeded, keyed by its refund ID so a repeat records nothing, with the order, the payment
  and the amount. A refund that later fails is recorded too (`RefundFailed`, same refund ID), so the book's refunded
  total follows Stripe's. Where a refund came from is read from the book (an order forfeited or captured by hand was
  ours), never from a marker on the refund. Rejected: only the vendor's refunds, ours taken as done once asked for,
  which leaves a failed one reading as refunded; only the charge's running refunded total, which loses each refund.
- **A refund in full of a paid order not yet collected ends it**, a no-show included: the vendor cancelled the sale.
  Its code answers `{ outcome: 'refunded', orderId }`, recording nothing; `HandOverWithoutCode` refuses it
  (`OrderClosedError('refunded')`); the end skips it and `UncollectedOrders` drops it. A partial refund, or any
  refund after collection, changes only the money. "In full": the order's refunded total, less refunds that failed,
  reaches the amount captured. Rejected: refunds never touching the order's life, which leaves a refunded order
  collectable and forfeits it later; any refund ending it, which stops a vendor refunding a missing dessert from
  handing over the rest.
- **The amount captured is recorded on `PaymentTaken` and `PaymentCapturedByHand`** (`amount`, in cents, from Stripe),
  so the book's money comes from Stripe at both ends. No such event exists in production yet. Rejected: the receipt's
  total, which holds only while Checkout charges exactly the lines; Stripe's running totals on each refund, a state
  that two refunds handled out of order would record backwards.
- **A refund or dispute is recorded on an order with money captured**, paid or captured by hand (forfeited included,
  as money only). On an order whose payment isn't recorded yet it is refused (`OrderNotPaidError`), and on one never
  placed (`UnknownOrderError`), so Stripe retries; a failure or a dispute's close the book hasn't seen opened is
  refused the same way. Rejected: recording a refund before its payment, an order holding money back before money in.
- **A refund in full that ends an order is recorded as such** (`OrderRefundedInFull`, beside the `PaymentRefunded` that
  completed it, in one append), as the other endings are: the uncollected orders drop it on that event, and item 12's
  email keys on it. Decided while building spec 11. Rejected: a flag on `PaymentRefunded`, a money event carrying the
  order's state; the view summing refunds itself, repeating the book's arithmetic.
- **An amount is a value object** (`Amount`, a whole number of cents above zero, else `InvalidAmountError`), in each
  command handler that takes one; events keep the number.
- **A failed refund changes only the money**: an order it ended stays ended, the customer owed what only the vendor
  can resend from the Dashboard.
- **Only disputes that move money are recorded**: `PaymentDisputed` when funds are withdrawn, with Stripe's dispute
  ID and the amount, then `DisputeWon` or `DisputeLost`. Not recorded: inquiries (no money moves), early fraud
  warnings, Stripe's reason, the €20 fee (Stripe's ledger; how it enters the closings is K6).
- **A dispute opened on a paid order not yet collected ends it**, as a refund in full does: its code answers
  `disputed`, `HandOverWithoutCode` refuses it (`OrderClosedError('disputed')`), the end skips it, the view drops it.
  A disputed charge can't be refunded, so a forfeit would retry forever. Winning doesn't reopen it. On a collected
  order it changes only the money.
- **What the customer is told comes from the book, not the vendor**: a refund in full before collection reads as the
  vendor cancelling and refunding, a partial one as the amount refunded (item 12). Reasons the vendor picks, from our
  app, are held for a trigger.
- **Names**: `PaymentRefunded` (`RecordPaymentRefunded`), `RefundFailed` (`RecordRefundFailed`), `PaymentDisputed`
  (`RecordPaymentDisputed`), `DisputeWon` and `DisputeLost` (`RecordDisputeWon`, `RecordDisputeLost`, the Stripe
  adapter picking one from the dispute's status); `refundId`, `disputeId`, `amount`, `refundedAt`, `failedAt`,
  `disputedAt`; the reasons and code outcomes `refunded`, `disputed`. Each event also names the order and payment.

## Specs

In `test/src/ordering/` unless marked. Amounts in cents: 1850 the default order, 500 and 1350 its two parts.

`record-payment-taken`
1. records the amount Stripe captured on the payment taken
2. records the amount Stripe captured on a payment captured by hand

`record-payment-refunded`

3. records a refund of a paid order, with its amount, collected or not
4. records nothing for a refund already recorded
5. records a refund of an order captured by hand, or forfeited
6. refuses a refund on an order not yet paid (`OrderNotPaidError`), or never placed (`UnknownOrderError`), recording
   nothing

An order refunded in full, rows in existing specs

7. `EnterCode` answers `refunded` for a paid order not collected refunded in full, recording nothing: in one refund,
   in two parts reaching the amount, and a no-show refunded in full
8. `EnterCode` collects an order refunded in part
9. `HandOverWithoutCode` refuses an order refunded in full, `OrderClosedError('refunded')`
10. `EndUncollectedOrders` records nothing for an order refunded in full
11. `UncollectedOrders` drop an order once refunded in full, keep it refunded in part

`record-refund-failed`

12. records a failed refund, with its amount
13. records nothing for a failure already recorded
14. refuses the failure of a refund the book hasn't recorded, so Stripe retries (its error named at its red)
15. leaves ended an order the failed refund had ended
16. a failed refund no longer counts toward a refund in full: an order refunded in part after one stays collectable

`record-payment-disputed`

17. records a dispute on a paid order, with its amount, collected or not
18. records nothing for a dispute already recorded
19. refuses a dispute on an order not yet paid, or never placed, recording nothing

An order disputed, rows in existing specs

20. `EnterCode` answers `disputed` for an order disputed before collection, recording nothing
21. `HandOverWithoutCode` refuses it, `OrderClosedError('disputed')`
22. `EndUncollectedOrders` records nothing for it, and `UncollectedOrders` drop it

`record-dispute-won` and `record-dispute-lost`

23. records the dispute won, or lost
24. records nothing for a dispute already closed; refuses one the book hasn't recorded opened, so Stripe retries
25. a dispute won leaves ended the order it had ended

## Found while grilling, in the sandbox (2026-12-14, `purpose: grill-refunds-2026-12-14`, all closed)

- A charge carries the PaymentIntent's metadata, our `orderId` included; a refund carries only metadata we set on it,
  but names its `payment_intent` and `charge`; a dispute's metadata is empty, and it names its `payment_intent`.
- A refund raises `refund.created`, `charge.refunded` (the charge's running `amount_refunded`) and `refund.updated`;
  a card refund is `succeeded` at once. A refund that fails does so asynchronously (`refund.failed`, status `failed`):
  with `pm_card_refundFail` it hadn't failed after 90 seconds, so its event is unobserved.
- A dispute raises `charge.dispute.created` and `charge.dispute.funds_withdrawn`, then `charge.dispute.closed` with
  `won` or `lost`; it withdraws the whole amount plus a €20 fee from the connected account, and leaves the charge
  unrefundable (`is_charge_refundable: false`).
- Unverified, for item 8: these as thin `v1.…` events on our event destination; whether a won dispute returns the fee;
  inquiries and early fraud warnings.

## When the item lands

- ADR 0067 amended: refunds and disputes recorded, their effect on an order, the amount captured.
- `docs/ORDERING-PLAN.md` row 6 brought in line.
- `NEXT_BEHAVIOURS.md`: item 1 deleted and the rest renumbered; this file deleted.
