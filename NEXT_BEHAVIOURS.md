# Next Behaviours

The single backlog (ADR 0017): what is left, one line per item, its reasons in the linked doc. What is done leaves
this file: the code, its specs, git and the ADRs hold it. Legal and website work track their own remaining sections:
`docs/PRIVACY-PLAN.md` · `docs/WEBSITE-PLAN.md` · `docs/MENTIONS-LEGALES-PLAN.md` · `docs/CGU-CGV-PLAN.md`.

To continue a workstream in a new session: read `CLAUDE.md`, then this file, then the plan sections, ADRs and
wireframes its next item names. A handover in the middle of a cycle (a red not yet green, a question unanswered)
leaves a short note for the next session, deleted once read.

## Where we stand

As of 2026-12-28. Ranked by what stands between today and the live client's first real payment (decided 2026-12-26):
urgent blocks it, or loses money or data once it happens. An item is cited by its name, since numbers move.

* next: the messages below sent (`docs/ORDERING-PLAN.md`, ADRs 0066–0084)
* production differs from `main` in: Ordering runs on production's own Stripe sandbox, on test cards, until no gate
  holds live payments back (*the swap to live keys*); assigning a subdomain is live once `api` and `admin-frontend`
  are deployed by hand on Render (`docs/ADMIN-PLAN.md`)
* how a behaviour is built: inner layers first (decided 2026-12-13), its domain and use case in the `test` project, on
  in-memory doubles, before its adapters, api and screens. A decision lives in the item it shapes until it lands, then
  in the code or an ADR; the plan holds the design that stays. Mock-ups:
  [canvas](https://claude.ai/artifact/SU6FzpABFXUKQVdCqEu9Bo)

## Urgent: before live payments

**To send now, the replies taking longest**

1. the lawyer — brief ready to send, 22 questions; no Market Miam text has been reviewed, so E1 asks for all of them
   (`docs/ordering-board/avocat.html`)
2. the accountant — brief ready to send, 10 questions, K7 confirming the VAT rates the vendor app offers, K8 the
   receipt's VAT rounding and numbering, K9 whether a payment refunded in full, with no sale, needs a receipt, K10
   whether a payment kept for an order not collected is a sale with VAT, K3 how long a departed vendor's receipts stay
   reproducible, ADR 0056's five years then amended to match (`docs/ordering-board/expert-comptable.html`)
3. the live client — their legal identity, then the footer's stopgap comes out (`docs/MENTIONS-LEGALES-PLAN.md` slice
   8); every dish's allergens (`docs/ALLERGENS-PLAN.md` slice 4); connecting Stripe from the vendor app
   only after the swap (item 9), never before: a vendor has one payment account and cannot register again (ADR
   0068), so a sandbox account would stay theirs; a walkthrough of the onboarding on a demo vendor first, if they
   want one (plan, R4); their storefront by then showing their name, what they sell, their contact details and their
   terms, which Stripe's live review reads (plan, R3)

**Last, just before the swap**

4. left from the vendor's counter board (landed 2026-12-23), for the owner, on a tablet: the switch to the board in
   landscape from 1024 px and back on rotation, the request card's movement, the height Safari's bars leave on a small
   iPad, none ever checked in a real browser; a code typed fast without the page zooming, on an iPhone and an iPad,
   and the board's width there once an order is ready; whether "Prête" should be recorded, shared by the vendor's
   devices and told to the customer, its weight as proof of a no-show asked of the lawyer (brief A2); the other
   screens' 640 px cap; the late opening's sheet on a phone, its stepper under *Commandes à partir de* at 390 px, and
   a late opening set on a demo stall the evening before, watched across the opening hour: *Modifier* turning into
   *Ouvrir maintenant*, orders starting at the chosen time (landed 2027-01-01, never seen on a device)
5. the owner, outside the repo — the art. 30 register and the sub-processor register, drafted 2027-01-01 as one
   workbook kept outside the repository (`docs/PRIVACY-PLAN.md` §2–3): to download, read once, and settle its marked
   points, the prospects' legal basis and retention, and who is controller for orders, which waits on the lawyer's C1;
   the DPAs: a dated copy of Stripe's, Honeycomb's, Render's with its trust page, Brevo's terms of use and Tally's,
   what covers a free plan at Auth0 and at Cloudinary, Stripe's and Tally's contracting entities read from the
   accounts, Brevo's own sub-processors read, and whether Better Stack receives anything personal; on Render, the
   api's `STRIPE_SECRET_KEY` and both webhook secrets from production's own sandbox, not checked (accounts: the
   platform's thin `v2.core.account…` events to `/api/webhooks/stripe/accounts`; payments: connected accounts' thin
   events to `/api/webhooks/stripe/payments`, whose types the api sets at boot, ADR 0076); `v2.core.account.closed`
   among the event types of the live accounts destination, at the swap, as in production's sandbox since 2026-12-31
6. the vendor's CGV page, the copy before *Commander*, every text producible from its hash, and *Check out* refusing a
    stale hash in words of its own — when the lawyer answers A1
7. the customers' privacy policy read by the lawyer (brief C1, annex 1): provisional at `/confidentialite` on every
    storefront with a legal identity since 2026-12-28, its date to change with its text. Open with the lawyer: each
    responsible for its own part, the vendor for the sale and Market Miam for the service; the order kept ten years
    as accounting records; a requester known by their order's link. The vendor's Express Dashboard shows each
    payment's email and cardholder's name (seen by the owner on a French sandbox account, 2026-12-31; not on a live
    one), which the policy and the brief say since that day
8. until the swap, every test order on a demo vendor, never on the live client's storefront: the log is not wiped
    (decided 2026-12-28, `docs/STRUCTURE-REVIEW.md`), so a test order there would stay in the client's books. None was
    made there so far, on the owner's word (2026-12-29), so no count of production's events is needed
9. the swap to live keys: production's Stripe keys changed once no gate above holds live payments back (decided
    2026-12-11), the live payments destination's ID replacing the sandbox's in `render.yaml` (ADR 0076)

No account takes live payments before the vendor's CGV page and the customers' privacy policy are on the storefront,
nor before the lawyer has answered A2 (the no-show clause), A5 (the order button) and D3 (the price wording and
« TVA non applicable »), and the accountant has confirmed K1 for a vendor under the *franchise en base*.

## Important: soon after, or when the work touches it

In priority order (ranked 2026-12-31).

1. Connect Stripe after a reload mid-registration (found 2026-12-12; grilled 2027-01-01, specs not yet listed); before
   a second vendor onboards. Today the wait lives in memory: after a reload the page offers a registration Ordering
   refuses while the first is open, though the api already answers `started`. Decided:
   - on load, a registration the api says is open resumes the wait, as if the button had just been pressed
   - a wait that runs out while the registration is still open says it is taking longer than usual and keeps asking,
     more slowly; no failure is shown while it is open, and every later load resumes
   - rejected: saying it is under way with a button to check; a new press taking over the open registration, or an
     old one being replaced, which could leave a second account at Stripe (ADR 0068)
2. a refused capture (grilled 2027-01-01, specs not yet listed): Stripe confirmed on 2026-12-28 that a valid hold can
   be refused at capture, rarely, the call answering `card_declined` and often no event following (plan, Q5). Today
   the order stays accepted for good, the vendor shown *Paiement…* and the customer told their code is coming; the
   platform never releases the hold. The sandbox can't refuse a capture, so the fake carries the case. Decided:
   - the order is ended as unpaid at once, the processor recording Stripe's refusal itself, an exception to R2;
     only on named codes that mean the card or the hold is gone, `card_declined` first, their exact list checked
     against Stripe's docs; any other refusal stays set aside for the operator, as today, so a fault in a request
     cannot end every order
   - `CaptureRefused`, then `OrderLeftUnpaid`, state `unpaid`; the processor's command `RecordCaptureRefused`
   - the customer is told, on the status page and in the ending email, a reason of its own: the bank refused the
     payment, nothing was charged, order again or pay at the stall; never why the bank refused
   - the vendor sees the red alert of an order fallen through after acceptance, in its own words, not to hand over,
     held until *Vu*
   - the hold is released, a hold already gone counting as released; the release's trace says whether one was found
   - `payment_intent.payment_failed` is not subscribed; to look for after the first real refusal, and add then
   - a payment that still arrives for an order left unpaid is refunded, as one captured by hand after a closure is
   - rejected: a retry offered to the vendor; only telling people while the order stays accepted; the stall's own
     refusal shown to the customer; the request's sound or an email for the vendor; setting aside a release that
     finds no hold
   - for the lawyer's reading of A1: the CGV say the card is charged at acceptance, not what follows a refusal
3. sweeps and subscriptions stopped cleanly at SIGTERM (found 2026-12-27; grilled 2027-01-01, specs not yet listed):
   nothing calls `enableShutdownHooks` and `tracing.ts` exits the process, so a pass or a poll in flight is cut at a
   deploy. The stop hooks exist on the subscriptions, the sweeps, the pool and the LISTEN connection, but SIGTERM
   never reaches them, and those of the subscriptions and sweeps do not wait for work in flight while the pool
   closes under it. A cut loses nothing, by ADR 0036 and 0084: it costs a repeated call and an error in the traces.
   Decided:
   - at SIGTERM the api starts no new work, lets the poll or pass in flight finish, closes the pool and the LISTEN
     connection, flushes its spans, then exits
   - it gives up after 25 seconds, saying what was still running, inside the 30 seconds Render waits before it
     kills (Render's docs, read 2027-01-01); `maxShutdownDelaySeconds: 30` written into `render.yaml`, to confirm
   - to look at while building: the customer-details sweep deletes keys then records the erasure, with no
     transaction seen around the two; and the outside services' own timeouts against the 25 seconds
   - rejected: waiting without a limit, Render's kill deciding; only routing SIGTERM to Nest, which removes the
     abrupt exit and not the cut; a longer delay on Render; a limit of 10 seconds
4. left from the operator's alarms (landed 2026-12-24): a first real alarm email to see arrive, none having left the
   fake Brevo; an alarm email in Brevo's sandbox contract; the admin's alarms in its operator contract; the list's
   times said in Paris, not the browser's zone; eight wrong codes to retune on the pilot's figures (ADR 0067); an
   alarm for a payment account registration left open beyond a few minutes, which only Stripe's confirmation or a
   failure ends: the vendor waits meanwhile (decided 2027-01-01)
5. a vendor's Stripe account closed, or no longer the platform's, recorded as a fact: the storefront stops taking
   orders that can never be paid and the vendor app says so, with its opposite when access returns. First, in the
   sandbox: telling a closed account's `403 forbidden` from a platform key that may not read accounts, or one lost
   permission would close every storefront; whether Stripe sends a notice after a closure; where the loss is seen
   first, a notice, a checkout or a capture. Until then the notice is set aside and dismissed by hand
   (ADR 0082), Stripe's `403 forbidden` on reading an account counting as a try (found 2026-12-26).
   Seen on the sandbox (2026-12-30) for an account the platform closed through the API: Stripe records
   `v2.core.account.closed`; the read answers 200 with `closed: true` and `configuration`, `requirements` and `metadata` null, so
   the read no longer says whose account it is, and is refused with `AccountClosedAtStripeError`, under which name
   the notice is set aside (2026-12-31; it failed as a `TypeError` before); a checkout, a capture and the v1 read answer `403 account_invalid`, as for an account the key
   cannot reach. Not seen: an account closed by Stripe or by its holder, or taken from the platform, and a key that
   may not read accounts. At its closure Stripe recorded one event, `v2.core.account.closed`, which production's
   accounts destination sends since 2026-12-31, on the owner's word. An account never onboarded was closed; one with
   card payments active not tried
6. the VAT number in a VAT-charging vendor's mentions légales, beside the VAT regime in the form; the live client
   enters theirs (decided 2026-12-12); urgent if a vendor charging VAT joins
7. a view rebuilt by a migration, refilled by the old version still running during the deploy, in the old shape: a
   versioned checkpoint and table, or the rewind once the old instance is gone. Before the next migration that rewinds
   one
8. a vendor's erasure emptying every Market Days view she appears in (catalogue, schedules, market days, market
   prices), the scenario asserting each empty; Ordering's views with the erasure of orders in flight, held for a
   trigger; her events stay readable, against the vendor policy's « définitivement illisible »: the lawyer's C5
9. erasures repeated after a restore: the vendors' conditions, article 13, promise it. Not urgent (the owner,
   2026-12-28). Grilled that day, its specs proposed and not agreed, nothing built:
   - only a vendor erased after the restore point needs action: its `VendorErased` is gone, its key and subdomain are
     back. Customers' details and a legal identity's scheduled shredding are erased again by their sweeps
   - the record outside the database is Auth0: an erasure deletes the vendor's user there and a restore does not
     bring it back. Rejected: a register by hand, a record written by the api, Honeycomb's traces
   - built, not a procedure by hand: a section on the admin dashboard, *Vendors with no Auth0 account*, always shown
     and saying so when empty, each row the vendor's ID, its subdomain if any, and *Erase*. Never an automatic
     erasure: a wrong answer from Auth0 would erase every vendor
   - listed: every vendor whose account the log says was opened, not erased, with no Auth0 account, from a new view
     of vendor IDs. Rejected: only vendors holding a subdomain, which misses one erased before it had a storefront
   - Auth0 not answering: the section says it could not be read and shows no rows
   - a short `docs/RESTORE-PROCEDURE.md` for the erasures and for the master key's Secret File, put back from one
     of the owner's two vaults and never made anew (2026-12-31), naming what it leaves out: orders and payments made
     after the restore point that Stripe holds and the log does not, and Cloudinary's photos, a backlog item then
   - specs proposed: in `test`, of two vendors with an opened account the one with no account at the provider is
     listed; an erased vendor is not; an invited one whose account is not opened is not; a listed vendor comes with
     its subdomain; the provider not answering fails the read. The vendor accounts' contract gains "which vendors
     hold an account", on the fake and on Auth0's adapter, past one page of users. The view's store, in memory and on
     Postgres, rebuilt. The api: the operator's route, refused to others; Auth0 unreachable answered as the account
     list is; end to end, a vendor whose Auth0 user is removed is listed, erased, then not listed. The admin: the
     section always shown; a row and its *Erase*; the unreadable state
   - defaults not confirmed: the use case as a query in the vendors package; the section's markup seen before it lands
10. the health route answering 503 with its body when the list of events set aside cannot be read: today a bare 500,
    the subscriptions and sweeps it had already read left out; the monitor pages either way (found 2026-12-27)
11. a processor's checkpoint advance that fails for a cause other than another instance: never a try and no failure
    on the handle span, so a database error that repeats at that statement is retried without end; the failed poll's
    span and the health route do report it. Telling a conflict from another failure there needs either the error's
    class or a checkpoint port that answers its outcome (found 2026-12-28 by review; tries behaved so before ADR 0084)
12. a processor's outside call made late by a stalled instance: only what its commands record is fenced by the
    checkpoint (ADR 0084), so an instance stalled before its call can still make it, for example open an Auth0
    account for a vendor erased meanwhile; and a stale instance whose command fails before its checkpoint is refused
    counts one false try. As before ADR 0084; a lease on the checkpoint would close both
13. the services' logs kept outside Render: today a crash's last lines live only in Render's log view. Proposed
    2026-12-28, not decided: Render's log stream to Better Stack, set once for the workspace in the two dashboards
    by the owner, no code (the source's token is a secret); then a line in `docs/O11Y-PLAN.md` and, once real lines
    are seen, an alert on error-level ones. Unverified: whether the Hobby workspace plan allows a stream, and whether
    crash output is included. The alternative, the api's logs to Honeycomb through OpenTelemetry, costs code and
    events, covers only the api and can lose a crash's last lines
14. a projection's failing event set aside too, once the dashboard can rebuild a view (`docs/ADMIN-PLAN.md`, slice 6):
    until then a stuck projection waits for its fix, the health check answering 503 (ADR 0082)
15. the storefront for search engines (found 2026-12-26): a title of its own for each page of a stall, all four sharing
    the stall's name today; structured data, the stall as a food business and its market days as events; a sitemap and
    a `robots.txt`, which answers 404; `noindex` taken off when a visitor moves from a page kept out to one indexed
    without a reload
16. the dashboard's days read again across midnight on a dashboard left open and awake, tomorrow's market having no
    countdown: an hourly re-read while no timer is pending was the lighter cure considered, a countdown from the
    server the heavier (found 2026-12-24, left 2026-12-26; `docs/LIVE-MODE-PLAN.md`, decision 79)
17. category and tags for dishes (`ItemAddedToCatalogue` v2), with event versions: event versions written and never
    read, and aggregates ignoring a type they don't know: one upcasting step on load

## Nice to have

**Vendor app**

* live mode's slice 3, the query split and the full-page *en direct* (`docs/LIVE-MODE-PLAN.md`)
* the bilan over time, slices 2 and 3, at the plan's trigger (`docs/BILAN-RETROSPECTIVE-PLAN.md`)
* a menu or settings page for the vendor app's home, once its list nears six or seven rows (decided 2026-12-12)
* remove an item's photo · clear the storefront's cover photo
* retiring an item that a market day has planned
* the schedule's cadence picker, every N weeks and one-off (the UI pins weekly)
* the prepared-state overlay (`docs/archive/MENU-DU-JOUR-PLAN.md`, decisions 4–5)
* variants: per-variant photos, incremental commands, drag-drop reorder (`docs/archive/DISH-VARIANTS-PLAN.md`)
* left from a day's menu choosing its formats (landed 2026-12-23), for the owner: the editor's format rows and the
  storefront's one-format dish to read on a phone; whether a usual choice of formats is remembered per market
* the vendor app's initial bundle, past its 700 kB warning (its error budget raised to 800 kB): load later what only
  `/dashboard` uses, the payment account first
* two banner wordings to confirm (`markets/market-schedule.effects.ts`)
* left from the buttons' one size (2026-12-26), for the owner to see: the vendor's catalogue, markets, legal identity,
  storefront form, Stripe and QR code screens, the pause sheet and the keypad, and the storefront's basket and order
  page, none compared before and after; four buttons that still state `px-3 py-2 text-sm` by hand

**Storefront**

* small, from the storefront's slice 1: the basket link above the iPhone safe area; links keeping the query; the
  wireframes' frame 8 (a basket line on one row, the sold-out line in the total); CORS for `*.localhost:4200`
* left from the banner behind the logo bar (landed 2026-12-24), for the owner, on an iPhone: the bar's blur and the
  parallax under it, seen only in headless Chromium; a next-market block of three lines
* left from the storefront's redesign (landed 2026-12-22), for the owner: the parallax to judge by eye on a phone; the
  order follow-up's changed wordings to read; the market's pitch under the code, which the storefront's answer holds
  and its view model drops; whether the basket-emptied alert on the home gets a dismiss; whether the first name is
  kept in session storage with the basket's lines, a reload losing it today
* the stall's pitch (*B12*) on the storefront's market card; mock-up first (decided 2026-12-09)
* the customer's order asked for only while its tab shows, as the storefront's refresh is: a hidden tab polls every 30
  seconds for nothing (found 2026-12-23)
* the storefront's words for *Check out*'s 429; mock-up and screenshots first

**Admin**

* the admin app's post-login Action brought into the repo, then rebuilding a projection (`docs/ADMIN-PLAN.md` slice 6)
* a rebuild emptying its view while it is read: fill a second table, then swap, with the admin's rebuild
  (`docs/ADMIN-PLAN.md` slice 6)

**Outside the repo**

* in Honeycomb, checked from a session on 2026-12-24 and still to see: `SampleRate` on
  the vendor's poll and the customer's order poll, neither polled in production yet, and a refused poll arriving
  whole; the 500 ms to retune once storefront reads have traffic, an uncached read taking 100 to 620 ms and 4% of them
  kept as slow; the api's metrics' volume, its logs not arriving; on the live screen's network tab, no `OPTIONS`
  before each poll; the website's Tally copy, CTA and demo link (`docs/WEBSITE-PLAN.md` §1–2); the api's `TZ` on
  Render deleted if kept (ADR 0072); Cloudinary's *Fetched URL* restricted; merged remote branches deleted (`git
  branch -r --merged origin/main`); the `STRIPE_SANDBOX_PAYMENTS_ACCOUNT` repository variable, `acct_1UlAwCFqcQZ2UPNd`

**Forks**

* who runs the instance, in one configuration: name, address, contact, website and source URL, hard-coded today in the
  mentions légales, the terms of sale, the website, the apps' footers and the api's `X-Source-Code`, so that a fork
  names its own operator and offers its own source (AGPL §13, `TRADEMARKS.md`; found 2026-12-25)

**Code quality**

From the review of 2026-12-04, by priority. Renames and small sweeps are made when the code is next touched.

1. `FindCustomerStorefrontHandler` asking for upcoming market days through the query bus or a port, not by injecting
   `FindUpcomingMarketDaysHandler`
2. the barrels of `market-days`, `event-sourcing` and `ordering` split into the domain and its adapters
3. `DishPrices.read` choosing a price by `typeof`: a stored discriminant or one factory per stored shape
4. code copied across the apps (`core/auth`, `core/http`, `euros.ts`, `allergens.ts`): share what hasn't drifted
5. `StartCheckout` refusing a disabled account through `MerchantCannotTakePaymentsError`, beside the trading day's
   `BasketRefusedError` with the same reason: quote through `Merchant.tradingOn(day)`, as `PlaceOrder` does, and drop
   the error and its api mapping (found 2026-12-13)
6. `EndUncollectedOrders` asking `TradingDays` each minute for every day holding paid orders not collected, about six
   reads a day: when the day's-end sweep's spans show in Honeycomb's volume, first its idle runs sampled, as the
   healthy polls are, then the day's end, the expiries and the key's shredding as one view of deadlines, due-time
   indexed, a day's end re-armed when Market Days moves it (decided 2026-12-16)
7. `DeliverableRequest` choosing by `createFor`'s `'refused'`: Stripe's refusal its own kind of account creation,
   chosen in the adapter (found 2026-12-16)
8. poll sampling keeping for good the entry of two requests served at once under one caller's `traceparent`: a request
   known by its server span, not its trace (found 2026-12-23; ADR 0026)
9. page objects for `markets/markets-list.spec.ts` and `market-days/bilan/bilan.spec.ts` (ADR 0062)
10. names to question, built 2026-12-23 and not yet questioned: poll sampling's `PollSampling`, `Poll`,
    `TracedRequest` and `Answer`; the storefront cache's `Storefronts`, `QueriedStorefronts`, `StorefrontCache` and
    `storefrontsFor`
11. the vendor app's facade fakes' name, open: `Fake…` (ADR 0061), `Spy…`, or a stub and a spy each
12. mutation testing for the apps: spike Stryker on `vendor-frontend`'s builder; templates stay with hand-made breaks
13. the event model's defaults confirmed, `tools/event-model/story.mjs`'s order first (`docs/EVENT-MODEL-PLAN.md`)
14. held from the dependency upgrade: TypeScript 7, until Angular, `typescript-eslint` and Nx accept it;
    `webpack-dev-server` 6, until `@nx/webpack` does
15. the api's build warning that `CloudinarySignedUpload` is not exported from `signed-uploads`: a type imported as a
    value in `fake-signed-uploads.ts`; the build succeeds (seen 2026-12-27)
16. a vendor with nobody to write to as an object of its own, where an `Option` is unwrapped by hand today: a legal
    contact of two kinds that receives an email or does nothing, for the vendor's order email
    (`brevo-vendor-emails.ts`), and a reply-to of two kinds for the stall's (`upstream-stalls.ts`). It touches the
    Vendors context's published language, so it is grilled first (found 2026-12-31)

## Held for a trigger

**Ordering**

* Brevo's paid plan, Starter: the free one sends 300 emails a day, about 75 orders for every vendor together, at four
  emails an order, and the collection codes past it come late or never. Starter's 5,000 a month is about 1,250 orders
  with no daily limit (Brevo's help pages, 2026-12-26) — when the owner opens to new vendors, or a day is likely to
  pass 50 orders (decided 2026-12-31)
* a quick add on the storefront's menu, "+" on a dish's row adding one at once, each row then showing its allergens —
  when customers find two taps per dish slow (decided 2026-12-22; the plan's storefront notes say why the sheet comes
  first)
* ordering again from an order's ending, the basket refilled without the dish that sold out — when customers ask, or
  abandoned endings show in the numbers (decided 2026-12-22)
* a directive fitting the storefront's status line to one line by measuring it — when a real line still wraps with the
  short wording and the scaling type (decided 2026-12-22)
* the vendor's pushes, an order placed and a customer's cancel, with the setup's *Installer l'application* and
  *Autoriser les notifications* (frames 17, 18), then a disabled payment account and a payment captured by hand — when
  the pilot shows orders expiring unanswered; grilled, slice B of `docs/VENDOR-NOTICES-SPECS.md` (decided 2026-12-21)
* a day's key living until midnight after the market ends — when a market may end after midnight
* Stripe's identifiers cut from an order ten years after it, as the customers' privacy policy announces — before the
  first order turns ten, or sooner if the lawyer shortens the period
* today's absence closing the day for orders, or refused for closing it — when a screen can declare one
* a checkout without our order ID going quiet and logged — if vendors ever move to the full Dashboard
* which of closed and ended wins — while only the customer's message differs
* the day's totals by VAT rate, with the monthly and annual closings and the publisher's attestation (Legal → Cash
  register) — when the first VAT-registered vendor takes orders, the accountant having answered K6 and K8; the live
  client is under the *franchise en base*, exempt (decided 2026-12-13)
* the rate limit counting IPv6 visitors by their /64 — when `api.marketmiam.fr` gets an IPv6 address; its counts
  shared — when the api runs a second instance
* an alarm to the operator for a dish back on sale within minutes of refusing orders — when the pilot shows a vendor
  doing it (decided 2026-12-30, ADR 0085)
* a pause offering to refuse the orders already waiting, all together — when the pilot shows orders expiring after
  a pause (decided 2026-12-30, ADR 0085)
* refunds started from the vendor app, with a reason from a short list told to the customer — when the pilot shows
  vendors refunding in part more than rarely, or customers asking why (decided 2026-12-14). A refund in part keeps one
  idempotency key for the vendor's request, not a key for each try: Stripe refuses a second refund in full, and
  takes a second one in part (2026-12-30)
* an early fraud warning recorded, telling the vendor not to hand over an order not yet collected — when the pilot
  sees one on the day of the sale
* the vendor told of a refund that failed — when the pilot sees one
* the storefront saying before the market opens that it takes orders from its opening — when the pilot shows customers
  coming early
* a vendor erased with orders in flight: holds released, paid orders not collected refunded, customers emailed (plan,
  *5, erasure*) — when a vendor taking orders asks to be erased (pushed back 2026-12-14)

**Event sourcing**

* a larger Postgres plan, `basic-1gb` at $19 a month against $6 — when real orders arrive or a storefront read passes
  500 ms again: since the pool of 26 December none did, the slowest 197 ms, and the database uses a fifth of its
  256 MB; about 4% of SELECTs still take 60 ms or more, the database's own (measured 2026-12-27)
* growth: the stream counted at each append, and every stream replayed whole, without snapshots — when load or append
  times climb in Honeycomb; the longest stream loaded had 50 events (`docs/findings/`, M6)
* the order deadlines as delayed jobs, one per order, in place of the sweeps: BullMQ on its PostgreSQL backend
  (`@nestjs/bullmq`), whose maturity is unchecked — when a deadline needs better than a minute or one pass no longer
  fits in a minute; for a second api instance alone, `@OnOneInstance` from `@nestjs/locks` on the sweeps is enough
  (weighed 2026-12-27)
* an event whose ciphertext does not authenticate set aside by a processor, not stopping it at the read: the read
  handing over events that decrypt when delivered, so the failure is the event's own try. It moves a processor past
  the tamper signal (ADR 0039), which stops it today; a missing master key version, raised for a whole read, stays a
  stop — when a first such event is seen, or with a projection's failing event set aside (decided 2026-12-30)
* a checkpoint knowing only a number: a new or renamed processor acts on all of history, and an event type added to a
  consumer is never read for the past. Each processor declaring where it starts, each consumer's types stored beside
  its checkpoint and a change reported at boot — before the next new processor that writes outward, or when a
  projection gains a type without its rebuild. Until then `known-processors.spec.ts` fails on a new or renamed
  processor and says what to decide, and a projection that gains a type is rewound by its migration (weighed
  2026-12-30: no processor is planned, and the item needs three decisions and days in the kernel)

**Everywhere** (rationale: `docs/archive/DEFERRED.md`)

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
* the storefront's cache shared between the api's instances, in a Redis-compatible store — when the api runs a second
  instance, with the rate limits' counts (decided 2026-12-23)
* the health route judging a subscription by what the tick sees, at the head healthy and behind for fifteen minutes
  dead, and its lag measured from the tick's read — each a change of its own (decided 2026-12-23)
* the views updated in the command's transaction, or an outbox written at append — if the views' lag or dead-lettering
  becomes the need (rejected for now 2026-12-23, ADR 0030's amendment)
* the customer's order answered `304` by the day's position, its poll loading and decrypting the day's whole book
  until then; not a view, which would hold the collection code in plain — when order polls or database load show in
  Honeycomb (found 2026-12-23)
