# The order list's times: specs

Temporary: the first slice of NEXT_BEHAVIOURS.md's *Ordering* item 3, the vendor app, points here until it lands; then
the code and its specs hold it, and this file goes.

The events carry every time: `OrderPlaced` its `answerBy`, `OrderAccepted` its `acceptedAt`, `OrderCancelled` its
`cancelledAt`, `OrderCollected` and `OrderCollectedWithoutCode` their `collectedAt`. The order list keeps only
`receivedAt`.

## Decisions

Decided 2026-12-17:

1. ***Réponse avant* kept by the projection**, read from `OrderPlaced`'s `answerBy`, as `receivedAt` is from its
   `placedAt`: the rule stays in Ordering, where the end time and the 10 minutes are. Rejected: the vendor app adding
   10 minutes to `receivedAt` and capping at the day's end, the rule twice, drifting once the pause changes it.
2. **Four named times**, Paris `HH:MM` strings as `receivedAt` is, each absent until it applies: `answerBy`,
   `acceptedAt`, kept once paid, `cancelledAt`, and `collectedAt`, with the code or without; an expired order reads
   its `answerBy`. Rejected: one `since`, the time of the latest state, losing *acceptée à* once paid; an `endedAt`
   beside them, repeating `answerBy` for an expired order, nothing showing the other ends.
3. **No backfill**: the table is empty; `answer_by` is `NOT NULL`, the other three nullable.
4. **Each card's top line**, in the app's *11h42*, the words asserted as *payée* is:

   | State | Line |
   |---|---|
   | awaiting an answer | reçue à 11h42 · réponse avant 11h52 |
   | accepted | acceptée à 11h40 · paiement en cours |
   | paid | acceptée à 11h40 · payée |
   | cancelled | reçue à 11h42; its reason: Annulée par le client à 11h47. Rien n’est débité. |
   | expired | reçue à 11h42; its reason: Sans réponse à 11h52 : refusée. Rien n’est débité. |
   | collected with the code | remise à 11h58 |
   | collected without it | remise sans code à 11h58 |

   Rejected: frame 4's bare *11:42 · réponse avant 11:52*, a time without its verb beside a deadline, in a second
   format.
5. ***Remises* newest first**, by the time handed over, an order just handed over and not yet listed with its time
   first of all: the group answers a customer coming back, almost always about one of the last. Rejected: by number,
   as built in *Remis sans code*. The deadline turning urgent near its end goes to the backlog, a ticking screen of
   its own.

## Specs

The projection, `test/src/ordering/order-list/order-list.spec.ts`:

1. a placed order lists the time it must be answered by, in Paris
2. an accepted order lists when it was accepted
3. a paid order keeps when it was accepted
4. a cancelled order lists when it was cancelled
5. a collected order lists when it was collected, with its code or without

The views' contract, in memory and on Postgres, `test/src/ordering/order-list-views.contract.ts`:

6. the views keep an order's four times through its latest state, a migration adding the columns

The api, through its api objects:

7. today's orders answer each order's times

The live screen's page spec, through its page object, on the facade's fake:

8. an order awaiting an answer says *reçue à 11h42 · réponse avant 11h52*
9. an accepted order and a paid one say *acceptée à 11h40 ·* before their payment
10. a cancelled order's reason says when it was cancelled
11. an expired order's reason says its deadline
12. under *Remises*, *remise à 11h58* for an order collected with its code, *remise sans code à 11h58* without
13. *Remises* lists the orders newest first, by the time they were handed over
14. an order just handed over, its time not yet listed, comes first under *Remises*

Then the screen by hand, screenshots before and after, against frames 3 to 5.
