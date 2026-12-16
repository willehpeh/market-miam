# The vendor's answers: specs

Temporary: slice 1 of NEXT_BEHAVIOURS.md's *Ordering* item 3, the vendor app, points here until it lands; then
ADR 0067 takes the api's retry, the code and its specs the rest, and this file goes.

## Decisions

Decided 2026-12-16:

1. **Accept and refuse first**, frames 3 and 4, with frame 5's two cases (decision 6). Rejected: the list sorted by
   state as a slice of its own, which the vendor can't act on; *paiement en cours*, *payée* and frame 5 whole in the
   same slice, twice the specs before anything lands.
2. **A lost append is retried by the api**: the accept and refuse routes run their command through `ConflictRetries`,
   as the payment webhook does, so the app reads every 409 as a refusal. Both commands only append, so a retry acts
   once. Rejected: the app retrying a 409 without `refused`, telling two 409s apart by their body, in every client;
   both, a retry inside a retry.
3. **Three groups**: `awaiting-answer` under *Nouvelles* with *Refuser* and *Accepter*; `accepted` and `paid` under
   *À remettre*, no buttons, *paiement en cours* and *payée* told apart in the next slice; `cancelled` and `expired`
   greyed under *Nouvelles* (decision 6); every other state hidden until its slice. The badge and *Nouvelles · N*
   count orders awaiting an answer. Rejected: closed orders kept under *Nouvelles* with their buttons; every closure
   greyed with no wording yet.
4. **The hold lives in the store**: a tap dispatches the held answer, an NgRx effect sends it after 5 seconds unless
   *Annuler* comes first for that order; a vendor who leaves the screen meant to answer, so it is sent. The bar empties
   by a CSS animation beside *Acceptée* or *Refusée*, without the seconds, checked by hand. Rejected: the hold in the
   card, a timer in a component that either drops the answer on leaving or needs teardown to send it; the seconds
   ticked by an `interval` in the card, or by the store, five actions a hold for display alone.
5. **An answer the api took is kept until the list knows it**: the order list is a checkpointed projection, so a poll
   just after a 204 can still say `awaiting-answer`. On a 204, an accepted order shows under *À remettre* and a refused
   one leaves the screen; while the list says `awaiting-answer` for that order, the kept answer wins, and once it says
   anything else, the list wins and the kept answer goes. A 409 `already-accepted` is kept as an accept: the book says
   it was accepted, from another phone. Rejected: reloading on 204 and showing what comes back, the card bouncing back
   to its buttons; the card left in place without buttons until a poll moves it. The poll stays at 5 seconds until
   Honeycomb shows a reason (Deferred, beside the `304`).
6. **An order never vanishes in front of the vendor**: one the customer cancelled or that expired unanswered, read
   from the list or from a 409 `cancelled` or `expired` on a held answer (kept as decision 5 keeps a 204), stays greyed
   under *Nouvelles* with its reason until *J'ai compris*. The vendor's own refusal leaves, the hold having shown it.
   Frame 5's time (*à 11:47*) waits for the order list to carry when the order closed. Rejected: a generic card for
   any 409, copy thrown away, a cancel between two polls still vanishing; every closure greyed with a generic reason.
7. **A send that fails** (no answer, a 5xx) drops the held answer: the card is back under *Nouvelles* with its buttons
   and a `role="alert"` on the card, gone at the next tap or once the order leaves *Nouvelles*. A second tap is safe,
   a repeat answering 204. Rejected: retrying first, the vendor waiting on top of the hold; the alert on the screen,
   not saying which order.
8. **Dismissals live in the store only**: after a reload, every cancelled or expired order not dismissed is greyed
   again. Rejected: only orders this session saw awaiting an answer, a vendor whose app was killed never told;
   localStorage behind a port, until the pilot shows reloads common.
9. **Out of this slice**: frame 4's *réponse avant 11:52*, which needs the order's deadline from the api.

## Specs

Outside in. The api's `ListedOrder` already carries `orderId` and `state`; the app's `ListedOrderView` reads them.

The api, `apps/api/src/app/ordering/order-answers.spec.ts`; the red needs both appends to load the day's book
before either saves: how, without production code ahead of the green, goes back to the owner before it is written.

1. an accept whose append loses to another on the day's book is retried, answering 204
2. a refuse the same

The vendor app: the live screen's page spec through its page object (`market-days/live-screen/`), on the facade's
fake; the facade's behaviour in `orders/orders.contract.ts`, against the fake and the store; the wait, the routes
and the api's answers in the store's own spec, down to `HttpTestingController`.

3. an order awaiting an answer is under *Nouvelles*, with *Refuser* and *Accepter*
4. an accepted or a paid order is under *À remettre*, without buttons
5. a collected order, and every closure but cancelled and expired, isn't shown: one table of states
6. the tab's badge and *Nouvelles · N* count only orders awaiting an answer
7. *Accepter* holds the answer: the card shows *Annuler* in place of its buttons
8. *Refuser* the same
9. *Annuler* within 5 seconds sends nothing, the buttons back
10. after 5 seconds, the accept is sent to `…/today/:marketId/:orderId/accept`
11. the refuse the same, to `…/refuse`
12. accepted, answered 204: the card under *À remettre* while the list still says `awaiting-answer`
13. refused, answered 204: the card gone while the list still says `awaiting-answer`
14. once the list says anything else, it wins over the kept answer
15. a 409 `cancelled` or `expired` greys the card with *J'ai compris* while the list still says `awaiting-answer`
16. a 409 `already-accepted` shows the card under *À remettre*, as a 204 accept does
17. an order the list says the customer cancelled is greyed under *Nouvelles* with *J'ai compris*
18. one that expired the same
19. *J'ai compris* takes the card away
20. a send that fails: the card back under *Nouvelles* with its buttons and a `role="alert"` on the card
21. that alert gone at the next tap

Then the screen by hand, screenshots before and after (CLAUDE.md, *Markup changes are seen*), the copy against
frames 3 to 5; ADR 0067 amended with the answers' retry; then a wide refactor sweep.
