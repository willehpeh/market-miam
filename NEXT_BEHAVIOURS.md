# Next Behaviours

The single backlog (ADR 0017): what is left, one line per item, its reasons in the linked doc. What is done leaves
this file: the code, its specs, git and the ADRs hold it. Legal and website work track their own remaining sections:
`docs/PRIVACY-PLAN.md` · `docs/WEBSITE-PLAN.md` · `docs/MENTIONS-LEGALES-PLAN.md` · `docs/CGU-CGV-PLAN.md`.

To continue a workstream in a new session: read `CLAUDE.md`, then this file, then the plan sections, ADRs and
wireframes its next item names. A handover in the middle of a cycle (a red not yet green, a question unanswered)
leaves a short note for the next session, deleted once read.

## Where we stand

As of 2026-12-16.

**Now**

* ordering, test-first from `test/src/ordering/` (`docs/ORDERING-PLAN.md`, ADRs 0066–0076), inner layers first:
  next, item 2a, the vendor's list, being grilled, then 2b, at the stall, its decisions taken; item 1, the swap to
  live keys, waits on the gates below it
* production differs from `main` in: Ordering runs on production's own Stripe sandbox, on test cards, until no gate
  holds live payments back (item 1); assigning a subdomain is live once `api` and `admin-frontend` are deployed by
  hand on Render (`docs/ADMIN-PLAN.md`)

**Waiting on someone else**

* the live client — their legal identity, then the footer's stopgap comes out (`docs/MENTIONS-LEGALES-PLAN.md`
  slice 8); every dish's allergens (`docs/ALLERGENS-PLAN.md` slice 4); a test Stripe onboarding, then connecting
  Stripe from the vendor app (plan, R4)
* the lawyer — brief ready to send, 19 questions; no Market Miam text has been reviewed, so E1 asks for all of them
  (`docs/ordering-board/avocat.html`)
* the accountant — brief ready to send, 9 questions, K7 confirming the VAT rates the vendor app offers, K8 the
  receipt's VAT rounding, K9 whether a payment refunded in full, with no sale, needs a receipt, K3 how long a departed
  vendor's receipts stay reproducible, ADR 0056's five years then amended to match
  (`docs/ordering-board/expert-comptable.html`)
* Stripe — one support message, ready to send (plan, *Open*): a valid hold refused at capture (Q5); an object
  fetched just after a thin event (ADR 0067); Express accounts if their preview ends, before the first live account
  (Q14); the live review taking a storefront on Market Miam's domain as the business URL (plan, R3)
* the owner, outside the repo — the website's Tally copy, CTA and demo link (`docs/WEBSITE-PLAN.md` §1–2); the art. 30
  register and the DPAs (`docs/PRIVACY-PLAN.md` §2–3); the trademark (`docs/MARKET_MIAM.md`); the api's `TZ` on Render
  deleted if kept (ADR 0072); Cloudinary's *Fetched URL* restricted; merged remote branches deleted (`git branch -r
  --merged origin/main`); the `STRIPE_SANDBOX_PAYMENTS_ACCOUNT` repository variable, `acct_1UlAwCFqcQZ2UPNd`; on
  Render, the api's `STRIPE_SECRET_KEY` and both webhook secrets from production's own sandbox (accounts: the
  platform's thin `v2.core.account…` events to `/api/webhooks/stripe/accounts`; payments: connected accounts' thin
  events to `/api/webhooks/stripe/payments`, whose types the api sets at boot, ADR 0076)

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

1. Stripe: production's swap to live keys once no gate below holds live payments back (decided 2026-12-11), the
   live payments destination's ID replacing the sandbox's in `render.yaml` (ADR 0076)
2. the api, in slices, each grilled, built and landed on its own, in the order a first real order reaches them
   (decided 2026-12-15):
   a. the vendor's list: each order's ID and its state, which accepting and refusing, already live, and the stall's
      codeless hand-over need, and item 3's every frame; grilled before the stall's specs, landing first (found and
      decided 2026-12-16); `OrderListProjection` follows every order event, a row per order holding its state, polls
      one indexed read; the book records an ending event beside a hold released on an order still open, a capture by
      hand on one not accepted and a dispute before collection, in the same append, as `OrderRefundedInFull`, so the
      list copies no rule and item 5's emails have the facts; no new processor; rejected: the list reading the book on
      each poll; the projection copying the book's three rules; the endings named `OrderReleased`,
      `OrderCapturedByHand` and `OrderDisputed`, one word per ending across events, 409s and states; rejected:
      `OrderEndedBy…`, a second naming family; production's log holds no order event, so the book reads those
      endings from the new events alone; the list answers `state` in the customer's query's words, the vendor app
      wording them; rejected: keeping `status`; words of the vendor's own (decided 2026-12-16)
   b. at the stall: `EnterCode` answering 200 with its outcome, `MalformedCollectionCodeError` a 400, at most 20
      attempts a minute per vendor, and `HandOverWithoutCode` (decided 2026-12-13); `OrderNotPaidError` a status; at
      `POST /orders/today/:marketId/code`, the code in the body, never a URL, and `…/:orderId/codeless-hand-over`,
      each ending on its act, as the vendor's answer does; rejected: a GET or QUERY, safe methods for a write that
      records every entry; one route for both; typing the code collects the order in one step, answered `collected`,
      against `already-collected`; rejected: finding the order, then *Remettre la commande* recording it, which
      adds a tap and leaves a code shown but not handed over unrecorded; the entry answers `{ outcome, order:
      { number, lines } }`, the lines worded as the list's, never the code, so the screen draws from the answer
      whatever the list holds; rejected: the order's ID alone, found in a list that carries none; `OrderNotPaidError`
      409 `{ refused: 'not-paid' }` through a filter of its own on `OrdersController`, the webhooks' left for Stripe
      to retry; rejected: 422, a status no other refusal uses; 400, which reads as our bug; the 20 a minute count
      every entry to `…/code`, matched, unmatched or malformed, before the command, per vendor from the login, the
      21st answered 429 with `Retry-After`, the codeless hand-over not counted; rejected: only unmatched entries,
      counted after their record; a count per market, a stolen session switching markets (decided 2026-12-16)
   c. the day: closing for the vendor; pausing and resuming online orders (`PauseOnlineOrders`, `ResumeOnlineOrders`,
      an `InvalidPauseDurationError` a 400); marking a variant sold out or available, and an optional `id` on each
      variant of the catalogue's requests
   d. the day's end: `ForwardsMarketDayClosures` and `RefundsForfeitedOrders` registered, the uncollected orders'
      projection on `PostgresUncollectedOrders`, and a sweep dispatching `EndUncollectedOrders` each minute (decided
      2026-12-13)
   e. the admin app's alarm on a vendor's repeated `UnmatchedCodeEntered` and on a payment captured by hand, the owner
      to design, Honeycomb having no trigger to spare
3. the vendor app: accept and refuse, each held 5 seconds, a bar emptying beside *Annuler*; *paiement en cours*, then
   *payée*, and only then *Remis sans code* (frames 3, 4); a refused order greyed in place until *J’ai compris* (frame
   5), and one whose hold Stripe released greyed as cancelled, though not by the customer, *paiement annulé*, and one
   whose payment the vendor captured by hand shown refunded, saying why; one withdrawn as the account stopped taking
   payments greyed in place, beside the account's banner (decided 2026-12-13); the code input, typed in three pairs,
   *12 34 56*, the order found shown handed over, with no *Remettre la commande* (frame 6 redrawn, decided
   2026-12-16), a code matching no paid order said above the keypad, its digits kept, and one whose order was already
   collected said so, showing the order (frames 6, 7), and one refunded in full or disputed said so; *remis sans code*
   (frame 8); the pause (frames 9, 10), from `FindMarketDay`'s `pause`, its default duration decided there; a dish
   with variants marked variant by variant, and the forms minting each variant's ID and sending it back on a revision;
   closing the day after a confirmation counting what awaits an answer and what is uncollected (frame 11) (decided
   2026-12-05); unscheduling the open day warning the vendor first when it holds paid orders not collected, which
   Ordering answers; a forfeited order's code said so (decided 2026-12-13)
4. the storefront's status page, showing the code once paid, in three pairs, and the customer's cancel, no receipt
   (decided 2026-12-16), Checkout returning the customer to `/commande/:marketId/:date/:orderId`, the page asking
   again every few seconds while the order answers 404 (decided 2026-12-16); an order whose hold was
   released, or withdrawn, shown cancelled, nothing charged (plan, *3a, 3b*); a sold-out variant shown as such, from
   `soldOutVariantIds`, matched by each variant's `id`, and a dish with every variant sold out greyed whole; the
   basket refused as `paused`, saying until when from the live day's `pause`
5. the customer emails and the vendor's pushes, each with the step that sends it once the email provider is in (plan,
   *Customer emails*, *Vendor pushes*); a payment captured by hand told to the vendor by push and by email, and to
   the customer by the refund email; an order withdrawn told to the customer by email (decided 2026-12-13); the
   setup's *Installer l'application* and *Autoriser les notifications*, locked on an iPhone until the app is
   installed (decided 2026-12-05; frames 17, 18); the refund email worded from the book, a refund in full before
   collection, on `OrderRefundedInFull`, as the vendor cancelling and refunding, a partial one as the amount refunded
   (decided 2026-12-14); the receipt by email only, its seller's identity as it stood on the day of the sale, from
   Market Days' history (decided 2026-12-16)
6. the vendor's scenario (`vendor-lifecycle.scenario.ts`) made realistic (decided 2026-12-11): her market day in use,
   a customer refused as the last portion sells out, the day closed by hand; a second vendor and more customers; a
   registration retried with *Réessayer*, an account held for information; the day's end, midnight's erasure and next
   week's market, once production's wiring can fake the clock; the erasure releasing what is in flight, a
   registration among it: one whose storefront the erasure took away before `CreatesPaymentAccounts` created its
   account throws `StorefrontNotPublishedError` and retries forever, holding back every registration behind it; fail
   the registration or skip it (found 2026-12-13)

Held for a trigger:
* a day's key living until midnight after the market ends — when a market may end after midnight
* a refused capture marking the order *payment refused, don't hand over* and alerting the vendor — when Stripe
  answers Q5, since the sandbox can't refuse one
* today's absence closing the day for orders, or refused for closing it — when a screen can declare one
* a checkout without our order ID going quiet and logged — if Q14 moves vendors to the full Dashboard
* which of closed and ended wins — while only the customer's message differs
* the day's totals by VAT rate, with the monthly and annual closings and the publisher's attestation (Legal → Cash
  register) — when the first VAT-registered vendor takes orders, the accountant having answered K6 and K8; the live
  client is under the *franchise en base*, exempt (decided 2026-12-13)
* the rate limit counting IPv6 visitors by their /64 — when `api.marketmiam.fr` gets an IPv6 address; its counts
  shared — when the api runs a second instance
* the vendor's CGV page, the copy before *Commander*, every text producible from its hash, and *Check out* refusing
  a stale hash in words of its own — when the lawyer answers A1
* refunds started from the vendor app, with a reason from a short list told to the customer — when the pilot shows
  vendors refunding in part more than rarely, or customers asking why (decided 2026-12-14)
* an early fraud warning recorded, telling the vendor not to hand over an order not yet collected — when the pilot
  sees one on the day of the sale
* the vendor told of a refund that failed — when the pilot sees one
* the storefront saying before the market opens that it takes orders from its opening — when the pilot shows
  customers coming early
* a vendor erased with orders in flight: holds released, paid orders not collected refunded, customers emailed (plan,
  *5, erasure*) — when a vendor taking orders asks to be erased (pushed back 2026-12-14)

No account takes live payments before those, and the customers' privacy policy, are on the storefront; the basket's
sentence then moves from the mentions légales' *Cookies* into it, and *Ce que nous collectons* stops saying the
storefront takes no orders.

## Code quality, by priority

From the review of 2026-12-04. Renames and small sweeps are made when the code is next touched.

1. the live day folding its events apart from the aggregate: `Stand` repeats `MarketDay.apply`'s menu, closed flag and
   pause, sharing only `MenuAvailability`, and `market-day-clock.ts` the called-off rule; one source for both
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
9. `StartCheckout` refusing a disabled account through `MerchantCannotTakePaymentsError`, beside the trading day's
   `BasketRefusedError` with the same reason: quote through `Merchant.tradingOn(day)`, as `PlaceOrder` does, and drop
   the error and its api mapping (found 2026-12-13)
10. `EndUncollectedOrders` asking `TradingDays` each minute for every day holding paid orders not collected: ask again
    at `min(endsAt, now + 15 minutes)` instead — when Honeycomb shows `FindLiveMarketDay` near the top (decided
    2026-12-13)

## Product

* a vendor's erasure emptying every Market Days view she appears in (catalogue, schedules, market days, market
  prices), the scenario asserting each empty; Ordering's views with the erasure of orders in flight, held for a
  trigger; her events stay readable, against the vendor policy's « définitivement illisible »: the lawyer's C5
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
