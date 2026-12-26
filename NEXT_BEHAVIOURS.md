# Next Behaviours

The single backlog (ADR 0017): what is left, one line per item, its reasons in the linked doc. What is done leaves
this file: the code, its specs, git and the ADRs hold it. Legal and website work track their own remaining sections:
`docs/PRIVACY-PLAN.md` · `docs/WEBSITE-PLAN.md` · `docs/MENTIONS-LEGALES-PLAN.md` · `docs/CGU-CGV-PLAN.md`.

To continue a workstream in a new session: read `CLAUDE.md`, then this file, then the plan sections, ADRs and
wireframes its next item names. A handover in the middle of a cycle (a red not yet green, a question unanswered)
leaves a short note for the next session, deleted once read.

## Where we stand

As of 2026-12-25.

**Now**

* ordering, test-first from `test/src/ordering/` (`docs/ORDERING-PLAN.md`, ADRs 0066–0078), inner layers first: next,
  item 1, a timed-out append, then items 2 to 4, before item 5, the swap to live keys, on the gates below it
* production differs from `main` in: Ordering runs on production's own Stripe sandbox, on test cards, until no gate
  holds live payments back (item 5); assigning a subdomain is live once `api` and `admin-frontend` are deployed by
  hand on Render (`docs/ADMIN-PLAN.md`)

**Waiting on someone else**

* the live client — their legal identity, then the footer's stopgap comes out (`docs/MENTIONS-LEGALES-PLAN.md`
  slice 8); every dish's allergens (`docs/ALLERGENS-PLAN.md` slice 4); a test Stripe onboarding, then connecting
  Stripe from the vendor app (plan, R4)
* the lawyer — brief ready to send, 21 questions; no Market Miam text has been reviewed, so E1 asks for all of them
  (`docs/ordering-board/avocat.html`)
* the accountant — brief ready to send, 10 questions, K7 confirming the VAT rates the vendor app offers, K8 the
  receipt's VAT rounding and numbering, K9 whether a payment refunded in full, with no sale, needs a receipt, K10 whether
  a payment kept for an order not collected is a sale with VAT, K3 how long a departed
  vendor's receipts stay reproducible, ADR 0056's five years then amended to match
  (`docs/ordering-board/expert-comptable.html`)
* Stripe — one support message, ready to send (plan, *Open*): a valid hold refused at capture (Q5); an object
  fetched just after a thin event (ADR 0067); Express accounts if their preview ends, before the first live account
  (Q14); the live review taking a storefront on Market Miam's domain as the business URL (plan, R3)
* the owner, by 21 January 2027 — whether to file the name as an EU or other foreign trademark: until then it keeps the
  French filing's date, 21 July 2026; the exact date to confirm with INPI (`TRADEMARKS.md`)
* the owner, outside the repo — in Honeycomb, checked from a session on 2026-12-24 and still to see: `SampleRate` on the vendor's
  poll and the customer's order poll, neither polled in production yet, and a refused poll arriving whole; the 500 ms
  to retune once storefront reads have traffic, an uncached read taking 100 to 620 ms and 4% of them kept as slow;
  the api's metrics' volume, its logs not arriving; on the
  live screen's network tab, no `OPTIONS` before each poll; the website's Tally copy, CTA and demo link (`docs/WEBSITE-PLAN.md` §1–2); the art. 30
  register and the DPAs (`docs/PRIVACY-PLAN.md` §2–3); the api's `TZ` on Render
  deleted if kept (ADR 0072); Cloudinary's *Fetched URL* restricted; merged remote branches deleted (`git branch -r
  --merged origin/main`); the `STRIPE_SANDBOX_PAYMENTS_ACCOUNT` repository variable, `acct_1UlAwCFqcQZ2UPNd`; on
  Render, the api's `STRIPE_SECRET_KEY` and both webhook secrets from production's own sandbox (accounts: the
  platform's thin `v2.core.account…` events to `/api/webhooks/stripe/accounts`; payments: connected accounts' thin
  events to `/api/webhooks/stripe/payments`, whose types the api sets at boot, ADR 0076)

**Next**

* held from the dependency upgrade: TypeScript 7, until Angular, `typescript-eslint` and Nx accept it;
  `webpack-dev-server` 6, until `@nx/webpack` does
* small, from the storefront's slice 1: the basket link above the iPhone safe area; links keeping the
  query; the wireframes' frame 8 (a basket line on one row, the sold-out line in the total); CORS for
  `*.localhost:4200`
* left from "demande" and the explanation of ordering (landed 2026-12-23), for the owner and the lawyer: the wording of
  the page at `/comment-ca-marche` and of the reworded emails to read; whether the CGV themselves should say
  "demande" before acceptance, beyond the one defining sentence added to article 5 (`docs/CGV-CLIENTS.md`)
* left from the keypad's answer to a code (landed 2026-12-22), for the owner: the two tones to hear on phones, an
  iPhone above all, never played in a browser, and to tell from the new-order chime; the panels' wording to read
* left from the banner behind the logo bar (landed 2026-12-24), for the owner, on an iPhone: the bar's blur and the
  parallax under it, seen only in headless Chromium; a next-market block of three lines
* left from the storefront's redesign (landed 2026-12-22), for the owner: the parallax to judge by eye on a phone; the
  order follow-up's changed wordings to read; the market's pitch under the code, which the storefront's answer holds
  and its view model drops; whether the basket-emptied alert on the home gets a dismiss; whether the first name is
  kept in session storage with the basket's lines, a reload losing it today
* left from the vendor's counter board (landed 2026-12-23), for the owner, on a tablet: the switch to the board in
  landscape from 1024 px and back on rotation, the request card's movement, the height Safari's bars leave on a small
  iPad, none ever checked in a real browser; a code typed fast without the page zooming, on an iPhone and an iPad, and
  the board's width there once an order is ready; whether "Prête" should be recorded, shared by the vendor's
  devices and told to the customer; the other screens' 640 px cap
* left from a day's menu choosing its formats (landed 2026-12-23), for the owner: the editor's format rows and the
  storefront's one-format dish to read on a phone; whether a usual choice of formats is remembered per market
* the admin app's post-login Action brought into the repo, then rebuilding a projection (`docs/ADMIN-PLAN.md`
  slice 6)
* *Code quality, by priority*, below: the first two are behaviours, the rest refactors

## Ordering, by importance and urgency

Inner layers first (decided 2026-12-13): each behaviour's domain and use case in `test/src/ordering`, on in-memory
doubles, before its adapters, api and screens. Most important and most urgent first, in the order a first real order
reaches it. A decision lives in the item it shapes until it lands, then in the code or an ADR; the plan holds the
design that stays. Mock-ups: [canvas](https://claude.ai/artifact/SU6FzpABFXUKQVdCqEu9Bo).

1. A timed-out append destroying its connection: past `query_timeout` twice, its `ROLLBACK` is dropped and
   `PostgresUnitOfWork` returns the connection to the pool with its transaction open, which can keep the append lock and
   lose later writes that reported success (reproduced on Postgres 16, 2026-12-26). Proposed: `client.release(error)`
   when the rollback fails, and `idle_in_transaction_session_timeout` on the database role
2. One vendor's failing event no longer stopping every vendor: `StripeApi` throws on any 403, which Stripe also answers
   for an account the platform can't reach, so one such capture blocks all later ones; the outage of 2026-12-21 had the
   same shape. Proposed: `account_invalid` recorded as a refusal, then dead-lettering, whose trigger, the first poison
   event, is met (`docs/O11Y-PLAN.md`)
3. A watchdog for the order deadlines: the health route pages for processors only, not for a stuck `unanswered-orders` or
   `uncollected-orders` nor for a failed sweep, and one order that throws ends both sweeps' run (found 2026-12-26, read
   from the code). Proposed: each order isolated, the sweeps and both projections on the health route
4. Outside calls no longer able to starve the api's connections: eleven processors call Stripe, Brevo or Auth0 inside
   their transaction, on a pool of ten, and Auth0's calls have no timeout (found 2026-12-26, read from the code).
   Proposed: Auth0's timeout first, then a pool of the subscriptions' own
5. Stripe: production's swap to live keys once no gate below holds live payments back (decided 2026-12-11), the
   live payments destination's ID replacing the sandbox's in `render.yaml` (ADR 0076)

Held for a trigger:
* a quick add on the storefront's menu, "+" on a dish's row adding one at once, each row then showing its
  allergens — when customers find two taps per dish slow (decided 2026-12-22; the plan's storefront notes say why the sheet
  comes first)
* ordering again from an order's ending, the basket refilled without the dish that sold out — when customers ask, or
  abandoned endings show in the numbers (decided 2026-12-22)
* a directive fitting the storefront's status line to one line by measuring it — when a real line still wraps with
  the short wording and the scaling type (decided 2026-12-22)
* the vendor's pushes, an order placed and a customer's cancel, with the setup's *Installer l'application* and
  *Autoriser les notifications* (frames 17, 18), then a disabled payment account and a payment captured by hand —
  when the pilot shows orders expiring unanswered; grilled, slice B of `docs/VENDOR-NOTICES-SPECS.md` (decided
  2026-12-21)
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

1. a missing view answered by a domain refusal and a `@Catch` filter, not a `NotFoundException`, in the
   `market-day`, `legal-identity`, `public-storefront` and `storefront` controllers (ADR 0045)
2. `FindCustomerStorefrontHandler` asking for upcoming market days through the query bus or a port, not by
   injecting `FindUpcomingMarketDaysHandler`
3. the barrels of `market-days`, `event-sourcing` and `ordering` split into the domain and its adapters
4. value objects wherever an ID crosses a port (decided 2026-12-10): Ordering's ports taking a `VendorId`, not a
   string; `RegistrationId` refusing an empty value; the publishable key
5. `DishPrices.read` choosing a price by `typeof`: a stored discriminant or one factory per stored shape
6. code copied across the apps (`core/auth`, `core/http`, `euros.ts`, `allergens.ts`): share what hasn't drifted
7. the vendor app's initial bundle, past its 700 kB warning (its error budget raised to 800 kB): load later what only
   `/dashboard` uses, the payment account first
8. `StartCheckout` refusing a disabled account through `MerchantCannotTakePaymentsError`, beside the trading day's
   `BasketRefusedError` with the same reason: quote through `Merchant.tradingOn(day)`, as `PlaceOrder` does, and drop
   the error and its api mapping (found 2026-12-13)
9. `EndUncollectedOrders` asking `TradingDays` each minute for every day holding paid orders not collected, about six
   reads a day: when the day's-end sweep's spans show in Honeycomb's volume, first its idle runs sampled, as the
   healthy polls are, then the day's end, the expiries and the key's shredding as one view of deadlines, due-time
   indexed, a day's end re-armed when Market Days moves it (decided 2026-12-16)
10. `DeliverableRequest` choosing by `createFor`'s `'refused'`: Stripe's refusal its own kind of account creation,
    chosen in the adapter (found 2026-12-16)
11. poll sampling keeping for good the entry of two requests served at once under one caller's `traceparent`: a
    request known by its server span, not its trace (found 2026-12-23; ADR 0026)
12. `FindOrderForCustomer` throwing `UnknownOrderError` for an order its webhook has not placed yet, four orders in
    five on the demo storefront, each leaving an error span for an outcome ADR 0067 expects: answer *not yet known*
    as an outcome, the controller still answering 404; when an alarm reads error spans, the noise costing only
    then: the operator's alarms, landed 2026-12-24, read events alone (found 2026-12-24)

From the structure review of 2026-12-19, recommended and not decided (`docs/STRUCTURE-REVIEW.md`): what only a wipe
allows.

## Event sourcing, by urgency

Found by the review of 2026-12-26, read from the code unless said; its four most urgent are Ordering's items 1 to 4. The
remedies are proposed, not decided.

1. a view rebuilt by a migration, refilled by the old version still running during the deploy, in the old shape: a
   versioned checkpoint and table, or the rewind once the old instance is gone
2. backups keeping a shredded key until their window closes: the delay said in the privacy text, which claims
   « y compris dans les sauvegardes » (`docs/PRIVACY-PLAN.md`), and erasures replayed after a restore
3. a checkpoint knowing only a number: a new or renamed processor acts on all of history, and an event type added to a
   consumer is never read for the past. Each processor declaring where it starts, each consumer's types stored beside
   its checkpoint and a change reported at boot
4. one event that can't be decrypted stopping all 26 consumers: decrypt only the events a consumer handles
5. event versions written and never read, and aggregates ignoring a type they don't know: one upcasting step on load,
   with the first version 2 (`ItemAddedToCatalogue`)
6. a rebuild emptying its view while it is read: fill a second table, then swap, with the admin's rebuild
   (`docs/ADMIN-PLAN.md` slice 6)
7. `withdraws-held-orders` reading `unanswered-orders`, which may lag, an order missed there left to expire: acceptable
   once Ordering's item 3 is done
8. growth: the stream counted at each append, and every stream replayed whole, without snapshots — when load or append
   times climb in Honeycomb; the longest stream loaded had 50 events (`docs/findings/`, M6)

## Product

* a vendor's erasure emptying every Market Days view she appears in (catalogue, schedules, market days, market
  prices), the scenario asserting each empty; Ordering's views with the erasure of orders in flight, held for a
  trigger; her events stay readable, against the vendor policy's « définitivement illisible »: the lawyer's C5
* the VAT number in a VAT-charging vendor's mentions légales, beside the VAT regime in the form; the live client
  enters theirs (decided 2026-12-12)
* live mode's slice 3, the query split and the full-page *en direct* (`docs/LIVE-MODE-PLAN.md`)
* the bilan over time, slices 2 and 3, at the plan's trigger (`docs/BILAN-RETROSPECTIVE-PLAN.md`)
* left from the operator's alarms (landed 2026-12-24): a first real alarm email to see arrive, none having left the
  fake Brevo; an alarm email in Brevo's sandbox contract; the admin's alarms in its operator contract; the list's
  times said in Paris, not the browser's zone; eight wrong codes to retune on the pilot's figures (ADR 0067)
* the storefront for search engines (found 2026-12-26): a title of its own for each page of a stall, all four sharing
  the stall's name today; structured data, the stall as a food business and its market days as events; a sitemap and
  a `robots.txt`, which answers 404; `noindex` taken off when a visitor moves from a page kept out to one indexed
  without a reload
* the vendor's page of an ended market: *Marché terminé* and *Faire le bilan* first, without the greyed-out dishes;
  mock-up first (found 2026-12-24)
* the dashboard's days read again across midnight on a dashboard left open and awake, tomorrow's market having no
  countdown: an hourly re-read while no timer is pending was the lighter cure considered, a countdown from the server
  the heavier (found 2026-12-24, left 2026-12-26; `docs/LIVE-MODE-PLAN.md`, decision 79)
* who runs the instance, in one configuration: name, address, contact, website and source URL, hard-coded today in the
  mentions légales, the terms of sale, the website, the apps' footers and the api's `X-Source-Code`, so that a fork
  names its own operator and offers its own source (AGPL §13, `TRADEMARKS.md`; found 2026-12-25)
* a menu or settings page for the vendor app's home, once its list nears six or seven rows
  (decided 2026-12-12)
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
* names to question, built 2026-12-23 and not yet questioned: poll sampling's `PollSampling`, `Poll`,
  `TracedRequest` and `Answer`; the storefront cache's `Storefronts`, `QueriedStorefronts`, `StorefrontCache` and
  `storefrontsFor`
* Connect Stripe after a reload mid-registration: resume the wait rather than offer a registration Ordering
  refuses while the first is open (found 2026-12-12)
* the customer's order asked for only while its tab shows, as the storefront's refresh is: a hidden tab polls every
  30 seconds for nothing (found 2026-12-23)

## Deferred — trigger-gated (rationale: `docs/archive/DEFERRED.md`)

* `vendorIdFrom` validation — when a failure scenario justifies it
* client-supplied idempotency's front gate — when a browser's key has no stream to name (ADR 0067)
* subscription as a publication requirement — with the first paid plan (ADR 0048)
* scoped projection reset — when full-log replay gets slow or erasure volume shows
* orphan-checkpoint detection — if a checkpoint is renamed
* lock-free appends — above ~50 appends/s or a climbing p99; a capped high-water mark
* per-type span attributes — on evidence (`docs/O11Y-PLAN.md`)
* an OTel collector, and tail-based sampling beyond the polls' — when volume warrants
* *Check out*'s attempt counts in Postgres — when the api runs a second instance (decided 2026-12-09)
* a checkpoint conflict answered, not thrown — when `subscription-poll-failed` gets an alert (CLAUDE.md)
* ops transport for `rebuild` — `docs/ADMIN-PLAN.md` slice 6
* one api read per vendor app screen — when mobile load time shows in Honeycomb (ADR 0066)
* the vendor's poll, every 15 seconds, answered `304` when nothing changed — when poll volume shows in Honeycomb
  (decided 2026-12-05)
* the storefront's cache shared between the api's instances, in a Redis-compatible store — when the api runs a
  second instance, with the rate limits' counts (decided 2026-12-23)
* the health route judging a subscription by what the tick sees, at the head healthy and behind for fifteen minutes
  dead, and its lag measured from the tick's read — each a change of its own (decided 2026-12-23)
* a subscription loading only its own event types, an event decrypted once its type is checked — when the ticks'
  reads show in the database's load (found 2026-12-23)
* the views updated in the command's transaction, or an outbox written at append — if the views' lag or
  dead-lettering becomes the need (rejected for now 2026-12-23, ADR 0030's amendment)
* the customer's order answered `304` by the day's position, its poll loading and decrypting the day's whole book
  until then; not a view, which would hold the collection code in plain — when order polls or database load show in
  Honeycomb (found 2026-12-23)
