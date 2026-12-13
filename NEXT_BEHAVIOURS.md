# Next Behaviours

The single backlog (ADR 0017): what is left, one line per item, its reasons in the linked doc. What is done leaves
this file: the code, its specs, git and the ADRs hold it. Legal and website work track their own remaining sections:
`docs/PRIVACY-PLAN.md` · `docs/WEBSITE-PLAN.md` · `docs/MENTIONS-LEGALES-PLAN.md` · `docs/CGU-CGV-PLAN.md`.

To continue a workstream in a new session: read `CLAUDE.md`, then this file, then the plan sections, ADRs and
wireframes its next item names. A handover in the middle of a cycle (a red not yet green, a question unanswered)
leaves a short note for the next session, deleted once read.

## Where we stand

As of 2026-12-13.

**Now**

* ordering, test-first from `test/src/ordering/` (`docs/ORDERING-PLAN.md`, ADRs 0066–0075), inner layers first:
  next, item 1, an order refused, cancelled or unanswered
* production differs from `main` in: Ordering runs on production's own Stripe sandbox, on test cards, until no gate
  holds live payments back (item 13); assigning a subdomain is live once `api` and `admin-frontend` are deployed by
  hand on Render (`docs/ADMIN-PLAN.md`)

**Waiting on someone else**

* the live client — their legal identity, then the footer's stopgap comes out (`docs/MENTIONS-LEGALES-PLAN.md`
  slice 8); every dish's allergens (`docs/ALLERGENS-PLAN.md` slice 4); a test Stripe onboarding, then connecting
  Stripe from the vendor app (plan, R4)
* the lawyer — brief ready to send, 19 questions; no Market Miam text has been reviewed, so E1 asks for all of them
  (`docs/ordering-board/avocat.html`)
* the accountant — brief ready to send, 8 questions, K7 confirming the VAT rates the vendor app offers, K8 the
  receipt's VAT rounding, K3 how long a departed vendor's receipts stay reproducible, ADR 0056's five years then
  amended to match
  (`docs/ordering-board/expert-comptable.html`)
* Stripe — one support message, ready to send (plan, *Open*): a valid hold refused at capture (Q5); an object
  fetched just after a thin event (ADR 0067); Express accounts if their preview ends, before the first live account
  (Q14); the live review taking a storefront on Market Miam's domain as the business URL (plan, R3)
* the owner, outside the repo — the website's Tally copy, CTA and demo link (`docs/WEBSITE-PLAN.md` §1–2); the art. 30
  register and the DPAs (`docs/PRIVACY-PLAN.md` §2–3); the trademark (`docs/MARKET_MIAM.md`); the api's `TZ` on Render
  deleted if kept (ADR 0072); Cloudinary's *Fetched URL* restricted; merged remote branches deleted (`git branch -r
  --merged origin/main`); the `STRIPE_SANDBOX_PAYMENTS_ACCOUNT` repository variable, `acct_1UlAwCFqcQZ2UPNd`, and
  the nightly key's permissions, without which the nightly contracts fail (ADR 0069); on Render, the api's
  `STRIPE_SECRET_KEY` and both webhook secrets from production's own sandbox (accounts: the platform's thin
  `v2.core.account…` events to `/api/webhooks/stripe/accounts`; payments: connected accounts' thin
  `checkout.session.completed` to `/api/webhooks/stripe/payments`)

**Next**

* held from the dependency upgrade: TypeScript 7, until Angular, `typescript-eslint` and Nx accept it;
  `webpack-dev-server` 6, until `@nx/webpack` does
* small, from the storefront's slice 1: a 500 from *Check out* reads as a lost connection; *Boutique introuvable*
  answers 200; `Euros` validating its cents (ADR 0007); the basket link above the iPhone safe area; links keeping the
  query; the wireframes' frame 8 (a basket line on one row, the sold-out line in the total); CORS for
  `*.localhost:4200`; the Render probe service; `GET …/ordering` out of
  *Check out*'s rate limit
* the admin app's post-login Action brought into the repo, then rebuilding a projection (`docs/ADMIN-PLAN.md`
  slice 6)
* *Code quality, by priority*, below: the first three are behaviours, the rest refactors

## Ordering, by importance and urgency

Inner layers first (decided 2026-12-13): each behaviour's domain and use case in `test/src/ordering`, on in-memory
doubles, before its adapters, api and screens. Most important and most urgent first, in the order a first real order
reaches it. A decision lives in the item it shapes until it lands, then in the code or an ADR; the plan holds the
design that stays. Mock-ups: [canvas](https://claude.ai/artifact/SU6FzpABFXUKQVdCqEu9Bo).

Domain and use cases:

1. an order refused by the vendor, cancelled by the customer before the acceptance reaches us, or unanswered for 10
   minutes: its hold released (step 3b); `Payments` learns release. Decided 2026-12-13: the lifecycle lives on the
   day's `OrderBook` (ADR 0067); `OrderPlaced` records `answerBy`, 10 minutes on, capped at the day's end, which the
   book enforces on acceptances and cancellations; `ExpireUnansweredOrders` expires what a view of orders awaiting an
   answer finds past it, dispatched each minute by an `UnansweredOrdersSweep` on the api's `Sweep`; one event per way
   an order ends: `OrderRefused` (the vendor), `OrderCancelled` (the customer), `OrderExpired` (the time), apart from
   `OrderNotPlaced`, an order the book never placed. Specs agreed 2026-12-13, in `test/src/ordering`: `RefuseOrder`
   (vendor, market, date, order ID) records `OrderRefused`, naming the payment and account, refuses after `answerBy`
   (`LateAnswerError`) and an order the book didn't place (`UnknownOrderError`), and records nothing when refused
   again; `CancelOrder` records `OrderCancelled`, refuses once accepted (`OrderAlreadyAcceptedError`), after
   `answerBy` (`LateAnswerError`) and an order refused or expired (`OrderClosedError`), and records nothing when
   cancelled again; `AcceptOrder` refuses an order refused, cancelled or expired, and `RefuseOrder` one accepted,
   cancelled or expired, `OrderClosedError` carrying the reason (`refused`, `cancelled`, `expired`); a view of orders
   awaiting an answer, in memory with its contract, listing an order once placed and dropping it once answered or
   ended; `ExpireUnansweredOrders` records `OrderExpired` for one the view lists past its `answerBy`, leaving one not
   yet due or answered since; `ReleasesHolds`, on `OrderRefused`, `OrderCancelled` and `OrderExpired`, releases the
   hold (`InMemoryPayments` learning release first) and tries again when Stripe gives no answer
2. *hold released*, recorded from Stripe's `v1.payment_intent.canceled`, Stripe's own 7-day expiry included (step 3b;
   decided 2026-12-13, apart from ending the order)
3. a payment account disabled: its held orders refused, its storefront taking no orders until it can take payments
   (step 3b, R4, Q11)
4. an order handed over with its code, matched against the day's open orders; a paid order handed over without it, as
   its own event, the customer emailed at once (step 4, Q7). Decided 2026-12-13: a code matching no paid order is
   recorded on the book, never capped, so an honest vendor is never locked out; the api answers at most 20 attempts a
   minute per vendor, against a script; the alarm on a vendor's repeated failures is the admin app's, the owner to
   design, Honeycomb having no trigger to spare
5. the market day ends: holds released; paid orders not collected become no-shows, unless the vendor closed by hand
   and didn't reopen, which refunds them; closing by hand refuses orders awaiting an answer; the day's totals by VAT
   rate (step 5); `Payments` learns refund
6. a refund recorded from Stripe's webhook, with its amount, partial ones included; a dispute opened, then won or lost
   (step 6, Q8, K6)
7. the vendor pausing new orders without closing the day, for a set time or until they resume, *Check out* refusing
   meanwhile (plan, *2, rush*)
8. a vendor erased with orders in flight: holds released, paid orders not collected refunded, customers emailed (plan,
   *5, erasure*)
9. a format sold out on its own (decided 2026-12-05): what is sold out is a format, a flat dish's being its item id,
   so `ItemMarkedAsSoldOut` stands and new events name a format; formats take a stable id first
10. the live day reporting a sold-out dish put back as available, as the storefront does (`SoldOutItems.keptBy`)
11. a storefront unpublished between a payment account's registration and its creation: `CreatesPaymentAccounts`
    throws `StorefrontNotPublishedError` and retries forever; fail the registration or skip it (found 2026-12-13)
12. open: whether `SetVatRates` refuses a vendor under the *franchise en base*, whom the screen already sends back

Then the outer layers, each after its domain:

13. Stripe: capture, a payment's order, release and refund on `StripePayments`, where capture, a payment's order and
    release throw until then; held to the `Payments` contract on `FakeStripe` and in the sandbox; the order's IDs set
    on the PaymentIntent at checkout (`payment_intent_data[metadata]`); the payment webhook,
    `v1.payment_intent.succeeded` recording `RecordPaymentTaken`; the refund and dispute webhooks; a refused
    onboarding link throwing an error of its own, as `DashboardLinkRefusedByStripeError` does; production's swap to
    live keys once no gate below holds live payments back (decided 2026-12-11)
14. the api: accepting (`LateAnswerError`, `UnknownOrderError`, `OrderAlreadyAcceptedError` and `OrderClosedError`
    with its reason as statuses), refusing, handing over, closing and pausing for the vendor; `FindReceipt` for the
    status page and the email; `CapturesPayments` and `ReleasesHolds` registered; the `UnansweredOrdersSweep`
    dispatching `ExpireUnansweredOrders` each minute; the view of orders awaiting an answer in Postgres; the code's
    random source, 6 digits, behind `CollectionCodes`; cancelling and the status page for the customer
15. the vendor app: accept and refuse, each held 5 seconds, a bar emptying beside *Annuler*; *paiement en cours*, then
    *payée*, and only then *Remis sans code* (frames 3, 4); a refused order greyed in place until *J’ai compris*
    (frame 5); the code input, typed in three pairs, *12 34 56*, a code matching no paid order said above the keypad,
    its digits kept (frames 6, 7); *remis sans code* (frame 8); the pause (frames 9, 10); closing the day after a
    confirmation counting what awaits an answer and what is uncollected (frame 11) (decided 2026-12-05)
16. the storefront's status page, showing the code once paid, in three pairs, and the receipt, its seller's identity
    as it stood on the day of the sale, from Market Days' history, and the customer's cancel (plan, *3a, 3b*)
17. the customer emails and the vendor's pushes, each with the step that sends it once the email provider is in (plan,
    *Customer emails*, *Vendor pushes*); the setup's *Installer l'application* and *Autoriser les notifications*,
    locked on an iPhone until the app is installed (decided 2026-12-05; frames 17, 18)
18. the vendor's scenario (`vendor-lifecycle.scenario.ts`) made realistic (decided 2026-12-11): her market day in use,
    a customer refused as the last portion sells out, the day closed by hand; a second vendor and more customers; a
    registration retried with *Réessayer*, an account held for information; the day's end, midnight's erasure and next
    week's market, once production's wiring can fake the clock; the erasure releasing what is in flight

Held for a trigger:
* a day's key living until midnight after the market ends — when a market may end after midnight
* a refused capture marking the order *payment refused, don't hand over* and alerting the vendor — when Stripe
  answers Q5, since the sandbox can't refuse one
* today's absence closing the day for orders, or refused for closing it — when a screen can declare one
* a checkout without our order ID going quiet and logged — if Q14 moves vendors to the full Dashboard
* which of closed and ended wins — while only the customer's message differs
* the rate limit counting IPv6 visitors by their /64 — when `api.marketmiam.fr` gets an IPv6 address; its counts
  shared — when the api runs a second instance
* the vendor's CGV page, the copy before *Commander*, every text producible from its hash, and *Check out* refusing
  a stale hash in words of its own — when the lawyer answers A1
* the storefront saying before the market opens that it takes orders from its opening — when the pilot shows
  customers coming early

No account takes live payments before those, and the customers' privacy policy, are on the storefront; the basket's
sentence then moves from the mentions légales' *Cookies* into it, and *Ce que nous collectons* stops saying the
storefront takes no orders.

## Code quality, by priority

From the review of 2026-12-04. Renames and small sweeps are made when the code is next touched.

1. the live day folding its events apart from the aggregate: `Stand` repeats `MarketDay.apply`, and
   `market-day-clock.ts` the called-off rule; one source for both
2. a missing view answered by a domain refusal and a `@Catch` filter, not a `NotFoundException`, in the
   `market-day`, `legal-identity`, `public-storefront` and `storefront` controllers (ADR 0045)
3. `FindCustomerStorefrontHandler` asking for upcoming market days through the query bus or a port, not by
   injecting `FindUpcomingMarketDaysHandler`
4. the barrels of `market-days`, `event-sourcing` and `ordering` split into the domain and its adapters
5. value objects wherever an ID crosses a port (decided 2026-12-10): Ordering's ports taking a `VendorId`, not a
   string; `RegistrationId` refusing an empty value; the publishable key
6. `DishPrices.read` choosing a price by `typeof`: a stored discriminant or one factory per stored shape
7. code copied across the apps (`core/auth`, `core/http`, `euros.ts`, `allergens.ts`): share what hasn't drifted
8. the vendor app's initial bundle, past its 700 kB warning (its error budget raised to 800 kB): load later what only
   `/dashboard` uses, the payment account first

## Product

* a vendor's erasure emptying every Market Days view she appears in (catalogue, schedules, market days, market
  prices), the scenario asserting each empty; Ordering's two views with item 8; her events stay readable, against
  the vendor policy's « définitivement illisible »: the lawyer's C5
* the VAT number in a VAT-charging vendor's mentions légales, beside the VAT regime in the form; the live client
  enters theirs (decided 2026-12-12)
* live mode's slice 3, the query split and the full-page *en direct* (`docs/LIVE-MODE-PLAN.md`)
* the bilan over time, slices 2 and 3, at the plan's trigger (`docs/BILAN-RETROSPECTIVE-PLAN.md`)
* a menu or settings page for the vendor app's home, once its list nears six or seven rows or the live day needs the
  room (decided 2026-12-12)
* remove an item's photo · clear the storefront's cover photo
* retiring an item that a market day has planned
* category and tags for dishes (`ItemAddedToCatalogue` v2)
* the schedule's cadence picker, every N weeks and one-off (the UI pins weekly)
* the prepared-state overlay (`docs/archive/MENU-DU-JOUR-PLAN.md`, decisions 4–5)

## Polish

* variants: per-variant photos, incremental commands, drag-drop reorder (`docs/archive/DISH-VARIANTS-PLAN.md`)
* the event model's defaults confirmed, `tools/event-model/story.mjs`'s order first (`docs/EVENT-MODEL-PLAN.md`)
* mutation testing for the apps: spike Stryker on `vendor-frontend`'s builder; templates stay with hand-made breaks
* the vendor app's facade fakes' name, open: `Fake…` (ADR 0061), `Spy…`, or a stub and a spy each
* two banner wordings to confirm (`markets/market-schedule.effects.ts`)
* the storefront's words for *Check out*'s 429; mock-up and screenshots first
* the stall's pitch (*B12*) on the storefront's market card; mock-up first (decided 2026-12-09)
* page objects for `markets/markets-list.spec.ts` and `market-days/bilan/bilan.spec.ts` (ADR 0062)
* Connect Stripe after a reload mid-registration: resume the wait rather than offer a registration Ordering
  refuses while the first is open (found 2026-12-12)

## Deferred — trigger-gated (rationale: `docs/archive/DEFERRED.md`)

* `vendorIdFrom` validation — when a failure scenario justifies it
* client-supplied idempotency's front gate — when a browser's key has no stream to name (ADR 0067)
* subscription as a publication requirement — with the first paid plan (ADR 0048)
* scoped projection reset — when full-log replay gets slow or erasure volume shows
* orphan-checkpoint detection — if a checkpoint is renamed
* per-event dead-lettering — on the first poison event (`docs/O11Y-PLAN.md`)
* lock-free appends — above ~50 appends/s or a climbing p99; a capped high-water mark
* per-type span attributes — on evidence (`docs/O11Y-PLAN.md`)
* an OTel collector and tail-based sampling — when volume warrants
* *Check out*'s attempt counts in Postgres — when the api runs a second instance (decided 2026-12-09)
* a checkpoint conflict answered, not thrown — when `subscription-poll-failed` gets an alert (CLAUDE.md)
* ops transport for `rebuild` — `docs/ADMIN-PLAN.md` slice 6
* one api read per vendor app screen — when mobile load time shows in Honeycomb (ADR 0066)
* the vendor's poll answered `304` when nothing changed — when poll volume shows in Honeycomb (decided 2026-12-05)
