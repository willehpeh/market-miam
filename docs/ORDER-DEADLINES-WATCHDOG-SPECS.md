# A watchdog for the order deadlines: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, urgent item 5). Grilled 2026-12-27.

## Decisions

1. **The sweeps stay.** Every durable way to act at a deadline ends as a poll for what is due, and the sweeps' list
   comes from the events, so an answered order just leaves it. Rejected: a timer per order, lost at a restart; a
   delayed job per order (BullMQ on Postgres), a second record of each deadline, held for a trigger; tick events in
   the store; a Render cron job.
2. **An order whose expiry fails is skipped and tried again at the next pass**; the count of its failures lives in
   memory, so a restart begins it again. Rejected: setting it aside with Run again and Dismiss, since an order that
   never expires keeps a customer's money on hold and the only remedy is a fix; logging alone.
3. **The health route judges a sweep on its failures and on its silence**, as it does a subscription. Rejected:
   lateness read from the projection, which says nothing of why and needs a measure per sweep.
4. **All four sweeps are on the route**, the two erasures included: a missed erasure is a legal promise missed that
   nobody sees by eye.
5. **Each sweep is built with one `Cadence`**, which holds its interval, the next pass a minute after a failed one,
   whatever the interval, and its silence threshold, the interval plus 15 minutes. Failing is five failed passes in
   a row, so every sweep pages about five minutes after it starts failing. The route asks the sweep, not the
   numbers. Rejected: five passes at each sweep's own interval, five days for the daily one; a threshold per sweep;
   a strategy interface with one kind.
6. **Isolation lives in the handler, and the command answers what failed.** An order sweep counts failures per
   order or per day: failures of different orders never add up, and one that leaves the list clears its count.
   Rejected: one command per order sent by the sweep, the rule then outside the use cases.
7. **Uncollected orders are isolated per vendor's day**, the order book's stream: loading, the trading day and the
   save all fail per day by nature. Rejected: ending order by order, N appends for one unlikely failure.
8. **The route gives names and counts under one status, `sweep-failing`**, silent or failing, answered after
   `stuck` and `events-set-aside`; which order and why is an error on the pass's span. Rejected: IDs on the open
   route; a dashboard section with no action to offer.

Not built: ending a pass early on an outage; a durable count.

## Specs

Use cases (`test`):

1. Two customers' orders are past their answer time and the first one's expiry fails: the second still expires.
2. `ExpireUnansweredOrders` answers which order failed, with the failure.
3. Two vendors' days have ended and the first one's ending fails: the second vendor's orders are still ended.
4. `EndUncollectedOrders` answers which vendor's day failed, with the failure.

Sweep and cadence (api):

5. A sweep whose pass fails tries again a minute later, whatever its interval.
6. A sweep is failing after five failed passes in a row; one clean pass clears it.
7. An order sweep is failing when the same order (or day) failed five passes in a row; failures of different orders
   do not add up, and an order that leaves the list clears its count.
8. A sweep is silent when no pass has finished for its interval plus 15 minutes.
9. A failed order is an error span of its own, `sweep left undone`, with the order's ID and the error's type; a pass
   that fails whole is one too, `sweep pass failed`. No span for a clean pass: two a minute for nothing.

Health route (api):

10. 503 `sweep-failing`, with each sweep's name and counts, while a sweep is failing or silent; 200 lists the four
    sweeps.
11. `stuck` and `events-set-aside` are answered before `sweep-failing`.

Scenario:

12. On Postgres, an order whose expiry fails leaves another order expiring, and the health route turns to 503 after
    five passes.

All twelve are built (2026-12-27), on the branch. At landing: an ADR for sweeps on the health route (or 0082 amended), `docs/O11Y-PLAN.md`, the *Held* line on
`withdraws-held-orders`.
