# The customer's order: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 2, slice a, points here until it lands, then the code and its specs
hold what stays.

`CancelOrder` is built in the package on the day's book, taking the vendor's ID; `FindReceipt` answers a paid order's
receipt. Neither is wired in the api, and no query answers an order's state to its customer. The customer's only
calls are the storefront, whether it takes orders, and *Check out*, whose Stripe page returns the customer to
`/commande`, naming no order.

## Decisions (2026-12-16)

1. **The customer's link names the order by its market, date and ID**, the vendor from the storefront's subdomain,
   so the path names the book; the ID is our `randomUUID`, never the order's number. Rejected: a token of its own on
   `OrderPlaced`, which needs a view choosing the stream a command writes to.
2. **One query of the order for its customer, read from the book**: its state, and its code once paid. The receipt
   goes by email only, through `FindReceipt` (item 5): it serves the customer's records, not the stall. Rejected: the
   receipt on the page too, which needs the seller's identity from Market Days' history for a copy the email
   already carries; a state query beside `FindReceipt`, two calls a view against the rate limit; leaving the state
   to item 4, which ships the cancel with nothing to show it by.
3. **The state in the book's own words**, an ended order by the reason the vendor's 409s answer, the storefront
   grouping them for the customer (item 4). Rejected: states grouped for the customer in Ordering, a second
   vocabulary kept in step with the book.
4. **An order the book hasn't placed yet answers 404**, as any unknown order; the storefront asks again every few
   seconds for a set time (item 4), the webhook usually following the customer's return within seconds. Rejected: a
   200 with a state the book doesn't have, which reads a mistyped link as on its way; the api holding the request
   until the order appears.
5. **The status query and the cancel count in a window of their own per visitor, 300 per 10 minutes**, apart from
   *Check out*'s 60: customers at a market often share an IP, and polling would eat their budget for paying.
   Rejected: one window shared with *Check out*; no limit, when a read loads a day's book.
6. **The routes mirror the vendor's answer.** `GET /public/storefront/:subdomain/orders/:marketId/:date/:orderId`:
   200 with the state, 404 for an unknown order or a storefront not published, 429 past the limit. `POST
   …/:orderId/cancellation`: 204, a repeat included; 409 `{ refused: 'already-accepted' }`; 409 `{ refused: <its
   reason> }` for an order closed; 404 for an unknown order. Rejected: `DELETE`, when a cancel removes nothing;
   `PUT …/cancelled`, which reads as a setting to undo.
7. **The code shows only while it can collect the order**: paid, not collected, not ended, a no-show included. Once
   the day's key is shredded at midnight it can't, and isn't shown: judged by the clock, from midnight, Paris time,
   on the market's date (2026-12-16). Rejected: the code from payment until the shredding, which shows a collected
   or refunded order a code that collects nothing; an answer of its own after midnight; the book recognising a
   shredded code, which puts event-sourcing's placeholder in Ordering for the hour before the sweep.
8. **Checkout's return address keeps `/commande` until item 4** builds the page that reads the order. Rejected:
   changing it here, which returns customers to a path the storefront doesn't serve.

Defaults: the query `FindOrderForCustomer`, answering `{ state, reason?, code? }` (rejected: `FindCustomerOrder`,
which reads as a kind of order; `TrackOrder`, which hides that it reads); `CancelOrder` takes the storefront's
subdomain, not the vendor's ID, its only caller being the customer and finding the vendor a port's call, as
`StartCheckout` does; an order collected with its code and one without it two states, `collected` and
`collected-without-code`, as the book records them; an order past its `answerBy` answered `expired` before the sweep
records it, as the book refuses an answer then; the routes on a controller of their own beside `CheckoutController`,
the vendor's answer's filters serving its refusals and the storefront's `NoStorefrontFilter` an unpublished one.

## Specs

The use case (`test/src/ordering/find-order-for-customer`)

1. answers an order awaiting an answer, `awaiting-answer`
2. answers an order accepted, its payment not yet taken, `accepted`
3. answers an order paid with its code, `paid`
4. answers a no-show with its code, `not-collected`
5. answers an order collected, with its code or without it, and no code
6. answers an order ended by the way it ended, and no code: `refused`, `cancelled`, `expired`, `withdrawn`,
   `released`, `captured-by-hand`, `refused-by-closing`, `forfeited`, `refunded`, `disputed`
7. answers an order past its deadline as `expired` before the sweep records it
8. answers an order not placed with its reason, `not-placed`
9. answers no code from midnight, Paris time, as the day's key is shredded
10. refuses an order the book never heard of (`UnknownOrderError`)
11. refuses a storefront not published (`StorefrontNotPublishedError`)

Cancelling (`test/src/ordering/cancel-order`)

12. cancels an order at its storefront's subdomain
13. refuses a cancel at a storefront not published

The api (`apps/api/src/app/ordering/customer-order.spec.ts`, through `Visitor`)

14. answers an order's state, 200
15. answers 404 to an order the book never placed, and to a storefront not published
16. records an order cancelled, answering 204
17. answers 409 `{ refused: 'already-accepted' }` to cancelling an order accepted
18. answers 409 with the order's reason to cancelling an order closed
19. answers 429 past 300 calls in 10 minutes from one visitor, the status query and the cancel counted together,
    *Check out*'s attempts apart

The book's rules behind 14 to 18 are held by the use cases' specs; these check the wiring (ADR 0064).

Preparation, in commits touching only fakes and spec setup: `Visitor` finds and cancels an order. Then a wide
refactor sweep.

## When it lands

An ADR only if building shows something hard to reverse, else an amendment to ADR 0067 as the vendor's answer had;
the code and its specs hold the rest. Delete this file and slice a from item 2, renumbering the rest.
