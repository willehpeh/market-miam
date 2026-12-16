# At the stall: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 2, slice b, points here until it lands, then the code and its specs
hold what stays. Built after slice a, the vendor's list (`docs/VENDOR-LIST-SPECS.md`), has landed.

`EnterCode` and `HandOverWithoutCode` are built in the package on the day's book, taking the vendor's ID. `EnterCode`
answers its outcome, `collected`, `already-collected`, `forfeited`, `refunded` or `disputed` with the order's ID, or
`unmatched`; a code not six digits is refused (`MalformedCollectionCodeError`). `HandOverWithoutCode` refuses an
order not paid (`OrderNotPaidError`), one ended (`OrderClosedError`) and one never placed (`UnknownOrderError`).
Neither is wired in the api.

## Decisions

Decided 2026-12-13: `EnterCode` answers 200 with its outcome, a mismatch recorded, never thrown;
`MalformedCollectionCodeError` a 400; at most 20 attempts a minute per vendor.

Decided 2026-12-16:

1. **The routes**: `POST /orders/today/:marketId/code`, the code in the body, never in a URL that access logs keep,
   and `POST /orders/today/:marketId/:orderId/codeless-hand-over`, each ending on its act as the vendor's answer does,
   the vendor from the login and the date today in Paris. Rejected: a GET or QUERY, safe methods for a write that
   records every entry; one route for both, the controller choosing by the field sent; `…/codeless`, a state rather
   than an act.
2. **Typing the code collects the order in one step**, answered `collected`, against `already-collected`; frame 6 is
   redrawn without *Remettre la commande* (item 3). Rejected: finding the order, then *Remettre la commande*
   recording it, which adds a tap and leaves a code shown but not handed over unrecorded.
3. **The entry answers `{ outcome, order: { number, lines } }`**, the lines worded as the list's, never the code, so
   the screen draws from the answer whatever the polled list holds. Rejected: the order's ID alone, found in the
   list; its ID beside the number and lines, which this screen never sends back.
4. **`OrderNotPaidError` answers 409 `{ refused: 'not-paid' }`** on the codeless hand-over, through a filter of its own
   on `OrdersController`, so the refund and dispute webhooks' stays unfiltered for Stripe to retry. Rejected: 422, a
   status no other refusal uses; 400, which reads as our bug.
5. **The 20 a minute count every entry to `…/code`**, matched, unmatched or malformed, before the command, per vendor
   from the login, the 21st answered 429 with `Retry-After`; the codeless hand-over, which names an order and can't
   guess a code, not counted. Rejected: only unmatched entries, counted after their record; a count per market, a
   stolen session switching markets.

Defaults: the codeless hand-over's 404 and 409s through the vendor's answer's filters (`UnknownOrderFilter`,
`OrderClosedFilter`); a malformed code's 400 through `DomainErrorFilter`; `AttemptWindows` taking its window's length
beside its budget; the refusal through `TooManyAttemptsFilter`.

## Specs

The use case (`test/src/ordering/enter-code`)

1. a code collecting an order answers its number and lines, worded as the list's, in place of its ID
2. a code naming an order already collected, forfeited, refunded or disputed answers its number and lines too

1 and 2 change what the existing rows assert: their green moves the rest off `orderId`.

The vendor's code entries (`apps/api/src/app/ordering`, as `checkout-attempts.spec.ts`)

3. once a vendor has made 20 in a minute, refuses the next, saying how many seconds to wait
4. lets them in again a minute after their first

The api (`apps/api/src/app/ordering/at-the-stall.spec.ts`, through `VendorApi`)

5. a code entered collects its order, answering 200 `{ outcome: 'collected', order }`, `OrderCollected` recorded
6. a code matching no paid order answers 200 `{ outcome: 'unmatched' }`, `UnmatchedCodeEntered` recorded
7. a malformed code answers 400; passes early through `DomainErrorFilter`, shown red by breaking `CollectionCode`'s
   check, then restoring it
8. answers 429 with `Retry-After` past 20 entries a minute from one vendor, recording nothing, the codeless hand-over
   not counted, another vendor apart
9. a codeless hand-over records `OrderCollectedWithoutCode`, answering 204
10. answers 404 to a codeless hand-over of an order the book never placed, and of another vendor's
11. answers 409 `{ refused: 'not-paid' }` to a codeless hand-over of an order not paid
12. answers 409 with the order's reason to a codeless hand-over of an order ended, refunded in full through Stripe's
    refund events

The book's rules behind 5 to 12 are held by the use cases' specs; these check the wiring (ADR 0064).

Preparation, in commits touching only test objects and spec setup: `VendorApi` enters a code and hands an order over
without one; an order paid today arranged through Stripe's payment events. Then a wide refactor sweep.

## When it lands

An amendment to ADR 0067, beside the vendor's answer in the api; the code and its specs hold the rest. Delete this
file and the slice from item 2, renumbering the rest.
