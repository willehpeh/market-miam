# Next Behaviours

The single backlog (ADR 0017). One line per item; rationale lives in the linked
doc. Legal and website work track their own remaining sections:
`docs/PRIVACY-PLAN.md` · `docs/WEBSITE-PLAN.md` · `docs/MENTIONS-LEGALES-PLAN.md` · `docs/CGU-CGV-PLAN.md`.

What is done leaves this file: git, the specs and the ADRs hold it.

## Where we stand

As of 2026-12-04. The one place that says what is moving, what waits on whom, and what
comes next; each line points at the doc that holds the detail. Update it when a line moves.

**Now**

* building ordering in `packages/ordering`, test-first from `test/src/ordering/` (`docs/ORDERING-PLAN.md`; ADRs 0066–0069): step 1's payment account, step 2's order placed (`POST /webhooks/stripe/payments`) and *Check out* (`POST /public/storefront/:subdomain/checkout`) built against the `Payments` fake and the in-memory profile. Ordering stays out of `AppModule` until the Stripe adapter (item 6), the rate limit (item 5) its gate. Now: the storefront's basket (item 1), slice 1's screens, its page, a dish edited from its sheet, a dish sold by format, and *Commander* through to Stripe's page with the customers' CGV (`docs/CGV-CLIENTS.md`, their SHA-256 sent at checkout) built, and a médiateur required of every vendor; next, the withdrawal line beside the CGV box, then the rest of slice 1
* ordering's design — rules R1–R4, the Connect setup (Accounts v2, direct charges, the Express Dashboard), the flow of steps 1–6, and the questions open with outsiders, in `docs/ORDERING-PLAN.md`; step 1's build in ADRs 0066–0069
* price: one package at 50 € HT a month, ordering included, no commission (`docs/MARKET_MIAM.md`)
* admin app — live at `admin.marketmiam.fr` (`docs/ADMIN-PLAN.md`): sign-in, the account list, inviting, erasing and assigning a subdomain built (slices 0–5, ADRs 0059–0065); the post-login Action's code still to come into the repo; assigning live once `api` and `admin-frontend` are deployed by hand on Render; next, rebuilding a projection (slice 6)

**Waiting on someone else**

* the live client — provide their legal identity, then the storefront footer's stopgap comes out (`docs/MENTIONS-LEGALES-PLAN.md` slice 8); declare every dish's allergens (`docs/ALLERGENS-PLAN.md` slice 4); a test Stripe onboarding; later, connect Stripe from the vendor app like any vendor (plan, R4)
* the lawyer — brief ready to send: 17 questions with dated copies of the texts and the draft vendor terms. No lawyer has reviewed any Market Miam text yet, so E1 asks for a full read of all of them (`docs/ordering-board/avocat.html`, `docs/CGU-CGV-PLAN.md`)
* the accountant — brief ready to send: 7 questions on cash-register software, e-invoicing, refunds and disputes, and dishes' VAT rates (`docs/ordering-board/expert-comptable.html`)
* Stripe — one message to support, ready to send (plan, *Open*): whether a valid hold can still be refused at capture, and what reports it (Q5); whether an object fetched just after a thin event shows that event's change (ADR 0067); what becomes of Express accounts if their preview ends, needed before the live client's first live account (Q14)
* the owner, outside the repo — the Tally form's copy, a CTA and the demo link checked on the real domain (`docs/WEBSITE-PLAN.md` §1–2); the art. 30 register and the DPAs (`docs/PRIVACY-PLAN.md` §2–3); the trademark registration (`docs/MARKET_MIAM.md`)

**Next**

* held from the dependency upgrade: TypeScript 7 until Angular, `typescript-eslint` and Nx accept it (they cap it below 6.1, at 6.x for Nx); `webpack-dev-server` 6 until `@nx/webpack` accepts it
* left from the dependency upgrade: the explicit `ChangeDetectionStrategy.OnPush` swept from the three apps (51 today), since Angular 22 makes it the default
* the code-quality review of 2026-12-04, after slice 1: its fixes ranked in *Code quality, by priority* below; the first three are behaviours, built test-first, the rest refactors under a green bar
* design: lo-fi wireframes of the market-day screen and the two-phase setup, second draft to agree (`docs/design/vendor-app-wireframes.html`); then the design system as a Design System artifact, and the screens mocked up in it (`docs/ORDERING-PLAN.md`, *Vendor app*)
* waiting for their moment in ordering: the order learns its vendor from its first event at 3a's first red, since a vendor may accept only their own orders; the order's state becomes state objects once 3a gives it a lifecycle; card payments become two kinds, each starting a checkout or refusing it and naming the event it is recorded as, read from Stripe's observation once, when item 11 gives the inactive one behaviour of its own (three comparisons of `'active'` choose behaviour today), and in the same refactor the merchant tells its account what Stripe observed and records the facts it answers, rather than asking it `is`, `cardPaymentsChangeWith` and `issueChangesWith`, so `NoAccount` keeps no method nothing reaches; one repository shape for vendor-scoped streams; the two order event builders' shared facts

## Ordering, by importance and urgency

Every ordering behaviour still to build, back end and front end, most important and most urgent first: the flow in the order a first real order reaches it, each screen beside the behaviour it shows, then what a pilot needs. A behaviour leaves the list when it lands; a decision and its reason live in the item it shapes until then, and in an ADR when it is hard to reverse or crosses contexts; the plan holds the ordering design that stays (`docs/ORDERING-PLAN.md`). Reranked with the owner on 2026-11-25 (*Check out* before onboarding goes live) and 2026-11-28 (the rate limit just before the Stripe adapter, since nothing of Ordering is reachable until then).

1. the storefront's basket and its way into *Check out* (plan step 7), slice 1's screens as the wireframes' third draft has them (`docs/design/storefront-basket-wireframes.html`), hidden in production until Ordering joins `AppModule`, its 404 read as taking no orders. Still to build, in order: the basket page saying there is no right of withdrawal beside the CGV box (L221-5; `docs/CGV-CLIENTS.md` article 10); before deploying, a check that no vendor's legal identity was recorded without a médiateur (such a storefront takes no orders until the vendor names one); the server comparing the CGV's hash with the vendor's text, now that `TermsOfSale` writes it, which waits for the lawyer's A1, since until then the check would guard a stand-in, and a keyed hash protecting nothing, the value handed to every visitor (decided 2026-11-29); each refusal in words; the cap kept in the basket; the poll flagging a dish that sells out, and saying so at the top of the storefront when the basket is taken away at the day's end. Decided for all of them: no copy agrees with a dish's name, whose gender we can't know (a refused line *Épuisé*); the basket keeps each line's dish and quantity only, priced from the featured market's menu, one truth for prices and availability; before the market opens the storefront stays as today
2. the vendor sees today's orders as they arrive: number, dishes, status, never the code, kept live on their screen (plan, *Flow* 2 and *Live updates*)
3. the vendor app's live order list (plan step 6)
4. `OrderPlaced`'s shape before anything is live: each line's VAT rate, from one rate the vendor sets on the platform and changes per dish where it differs, set in the vendor app (decided 2026-12-04, subject to change if the accountant's K7 says otherwise); the customer's email, read from the completed page, sealed under the day's key, the day-key store and its expiry built with it, a hold recorded after midnight placed without it; and whether it records the account, which capture will need; the customer's acceptance of the vendor's CGV, the hash of the text accepted, read from the completed page (plan, *5, the day's key*)
5. *Check out* rate-limited per IP, read from Cloudflare's `CF-Connecting-IP`: the gate on Ordering joining `AppModule`, so nothing anonymous goes live unprotected; only *Check out* for now, order status with its page (plan, *Calls with no login*). Its behaviours, ranked: a visitor past the budget refused with 429 before Market Days or Stripe is asked; visitors told apart by `CF-Connecting-IP`; a forged `X-Forwarded-For` making no one new; the refusal lifting once the window passes; every attempt counting, whatever its answer; `Retry-After`. Still to decide: the budget and its window, allowing for customers sharing a mobile carrier's address; our own limiter or `@nestjs/throttler`; the 429's body; counts in memory, not Postgres; a request without the header
6. the Stripe adapter, accounts and payments: the account created from the registration, the page created on the vendor's account, the completed page fetched with `Stripe-Context` and its lines; the accepted terms' hash in the page's metadata beside our order ID; a completed page without our order ID failing loudly, the adapter throwing, since only our own bug could make one (decided 2026-11-25); its contract run nightly against the sandbox with a restricted key, a GitHub secret before the first run; both webhook secrets in `render.yaml` and `.env.example`, set by `bootProductionApp`; Stripe's success and cancel addresses, a stand-in for success until the status page, the cancel address returning to the basket's page, and the basket kept across the trip in the tab's session storage, keyed by storefront and day, with its line in the privacy text, and `/panier`, rendered on the server today and so empty there, rendered in the browser only or the server's empty page shows before the lines; Ordering into `AppModule`, `PostgresMerchantViews` bound in the Postgres profile with it (ADR 0069). Found in the sandbox: each Checkout line carries its dish and variant in its own metadata, read back through `expand[]=line_items`, which Stripe's docs omit from their example, and an inline price leaves one inactive Product per line on the account (2026-11-22); a page completed with a held card reads `status: complete` and `payment_status: unpaid`, its PaymentIntent `requires_capture`, and its thin event reads `type: v1.checkout.session.completed` with `related_object: { id: cs_…, type: checkout.session, url: /v1/checkout/sessions/cs_… }` and the v1 event in `snapshot_event` (2026-11-25, on the platform account); a thin event about a connected account's object names the account in `context`, Stripe listing the event only when asked as the account (`Stripe-Context`) and fetching the object only with `Stripe-Account` or `Stripe-Context` set, `resource_missing` without (2026-11-24, on a Customer; a payment's own event not yet seen)
7. the vendor app's *Connect Stripe*: the registration started from the vendor's browser with an account token, *Réessayer* resending the same registration, with no automatic resend and no offline queue (plan, R3, R4)
8. the vendor accepts an order within 10 minutes, capped at the day's end; the hold is captured, the payment recorded from Stripe's webhook, and the customer's code made (step 3a, Q5)
9. the vendor app's accept and refuse, each held 5 seconds, a bar emptying beside *Annuler*, so a mistaken tap can be undone (decided 2026-12-05); the storefront's status page, showing the code once the payment is taken (plan, *3a, 3b*)
10. an order refused by the vendor, cancelled by the customer from the status page until the acceptance reaches us, or left unanswered for 10 minutes: its hold released, recorded from Stripe's webhook; the scheduler built with it; on the vendor's screen the order stays in place, greyed, its reason said, until they tap *J’ai compris* (decided 2026-12-05) (step 3b)
11. a payment account disabled: its held orders refused, and its storefront taking no orders until it can take payments again (step 3b, R4, Q11)
12. an order handed over with its code, matched against the day's open orders; the vendor app's code input (step 4)
13. a paid order handed over without its code, as its own event, the customer emailed at once; the vendor app's *remis sans code* (step 4, Q7)
14. the market day ends: remaining holds released; paid orders not collected become no-shows, unless the vendor closed by hand and didn't reopen, which refunds them; closing by hand refuses the orders awaiting an answer, and asks the vendor to confirm when any await an answer or paid orders are not collected, counting both (decided 2026-12-05) (step 5, plan row 5)
15. the day's customer details erased at midnight, Paris time, its key shredded (step 5)
16. a refund recorded from Stripe's webhook, with its amount, partial ones included (step 6, Q8)
17. a dispute opened, then won or lost, as events of its own (step 6, K6)
18. the live day reports a sold-out dish taken off the menu and put back as available, as the storefront does (`SoldOutItems.keptBy`): rare, needed before the pilot
19. the vendor pauses new orders without closing the day, for a set time or until they resume, and *Check out* refuses while paused; the vendor app's pause (plan, *2, rush*)
20. a vendor erased with orders in flight: holds released, paid orders not collected refunded at once, customers emailed (plan, *5, erasure*)
21. the customer emails and the vendor's pushes, each landing with the step that sends it once the email provider is in (plan, *Customer emails*, *Vendor pushes*, and step 7)

Held for a trigger, unranked: a refused capture marking the order *payment refused, don't hand over* and alerting the vendor, when Stripe support answers Q5, since the sandbox can't refuse one; whether today's absence closes the day for orders or is refused in favour of closing it, when a screen can declare it (the api takes an absence already, `POST /market-schedules/:scheduleId/absences`, and the live day leaves it out); a checkout without our order ID going quiet and logged, if Q14 moves vendors to the full Dashboard, where they can sell through their own account; which of closed and ended wins, unpinned while only the customer's message differs; the rate limit counting IPv6 visitors by their /64, when `api.marketmiam.fr` gets an IPv6 address; its counts shared between instances, when the api runs a second one; the vendor's CGV page and the copy before *Commander*, when the lawyer answers A1, every text shown producible again from its hash, and *Check out* comparing the accepted hash with the vendor's current text, a stale one refused in words of its own; the storefront saying, before the market opens, that it takes orders from its opening, when the pilot shows customers coming early, Market Days' storefront answer then carrying the day's phase. No vendor's account takes live payments before those, and the customers' privacy policy, are on the storefront.

## Code quality, by priority

From the review of 2026-12-04: drift and correctness first, then boundaries, then naming, most costly to put off first.

1. the live day folds its events apart from the aggregate: `Stand` (`packages/market-days/src/live-market-day/stand.ts`) repeats `MarketDay.apply`, and `market-day-clock.ts` repeats the called-off rule; one source for both
2. a missing view answered by a domain refusal and a `@Catch` filter, as `no-storefront.filter.ts` does for Ordering, not by a `NotFoundException` in four Market Days controllers (`market-day`, `legal-identity`, `public-storefront`, `storefront`; ADR 0045)
3. `FindCustomerStorefrontHandler` asking for upcoming market days through the query bus or a port, not by injecting `FindUpcomingMarketDaysHandler`
4. the package barrels of `market-days`, `event-sourcing` and `ordering` split into the domain and its adapters (`/postgres`, `/testing`), so a consumer can't reach an adapter by accident
5. Ordering's ports and records in value objects, not strings: `TradingDays.forVendorAtMarketOn`, `MerchantViews.findByVendor`, `HeldOrder`, `Checkout` (`VendorId`, `MarketId`, `LocalDate`)
6. `DishPrices.read` choosing a price by `typeof` (`catalogue/item/dish-prices.ts`): a stored discriminant or one factory per stored shape
7. Ordering's account vocabulary: `Merchant`, `MerchantAccount`, `CurrentAccount`, `ObservedAccount` and `MerchantView` for one idea; `MerchantViewStore` beside `MerchantViews`; `NoAccount` to `NoPaymentAccount`. Names to agree with the owner
8. one style for Ordering's ports, agent nouns recommended: today `Merchants`, `CreatesPaymentAccounts` and `PaymentAccounts` take three
9. names that mislead: `vendorIdFrom` returns a string, not a `VendorId`; `DataKeys.getOrCreateKeyFor`, `keyFor` proposed; the commands `RecordVendorAccountOpened`/`Closed` read as events; *bilan* and *unrated* (`FindUnratedMarketDays`) name one thing
10. file names: `in-memory.event-store.ts` beside `in-memory-vendor-accounts.ts`, one separator; files named for their class, as `TracingPostgresNotifications`, `TracingCommandGateway` and `TracingQueryGateway` are not (`apps/api/src/app/event-sourcing/tracing/`)
11. frontend ports named apart from what they serve: vendor `Vendor` only registers (`VendorRegistration`); `Catalogue`, `MarketDays` and `Storefronts` collide with components and view models
12. frontend suffixes and layout: `-form` and `-page` throughout (`AddItem`, `AddSchedule`, `landing`, `welcome`, `bilan`); one state folder (`catalogue/state/` against `market-days/store/`, flat elsewhere) and actions in one place; one selector prefix per app (`mm-`, `app-`, `admin-`)
13. code copied across the apps (`core/auth`, `core/http`, `euros.ts`, `allergens.ts`): diff each pair, then share what has not drifted
14. `add-item.ts` (556 lines) split into presentational parts, a single price and variants
15. the test project's `test-data.ts` files and `Test*` classes named for their command, as builders (`RegisterVendorBuilder`)
16. `StubClient` (`test/src/event-sourcing/postgres-notifications.spec.ts`) is a spy: named `SpyPgClient`, or a fake with conditions and the spec asserting its lifecycle
17. fakes' file names in one form: `fake.token-verifier.ts` beside `fake-event-handler.ts`

## Product

* ordering — same-day orders from a live market day's menu, paid online at order, collected with a code (`docs/ORDERING-PLAN.md`). Decided 2026-10-04: the live client and every prospect need it before Market Miam is usable. The plan's *Order of work* runs it: lawyer and accountant, a test Stripe onboarding, then the `packages/ordering` context
* allergens per dish — the 14 declared in the dish form and shown in the storefront's dish sheet, ahead of ordering (`docs/ALLERGENS-PLAN.md`). Slices 1–3 deployed; the rollout asks the live client to declare every dish
* live mode — the storefront leads with the market the vendor is standing in (`docs/LIVE-MODE-PLAN.md`). Slice 3 remains: the query split and the full-page *en direct* takeover, which the storefront lacks nothing concrete for
* what the bilan says over time (`docs/BILAN-RETROSPECTIVE-PLAN.md`): slices 2 and 3, a *Ce qui se vend* page per market and the transpose on a catalogue dish, deferred until the plan's trigger
* remove item photo · clear storefront cover photo
* retiring an item doesn't check if it's been planned
* category + tags for dishes (`ItemAddedToCatalogue` v2, form + list cards)
* schedule cadence picker: every-N-weeks + one-off (domain/API/read model support both; the UI pins weekly)
* prepared-state overlay — design pass done: menus join onto occurrences (`docs/archive/MENU-DU-JOUR-PLAN.md`, decisions 4–5). Closing shipped and *open* was rejected (ADR 0049), so nothing blocks the attended state now

## Polish

* the legal identity form to the vendor app's error design, decided on 2026-12-04: it disables its submit button and shows a field's message once it is left, where the other forms keep their submit button pressable and flag a field only when the vendor tries to save, until it changes (`core/attempt.ts`). Left unpinned until then: its reasons under the button for the SIRET, the legal name and the société's fields, and its SIRET message waiting for a touch
* a feed that failed to load still reads as emptiness everywhere but the price editor: the menu editor, the dashboard and the other screens show an empty carte, no markets or blank prices under the generic banner. The price editor holds its feeds as one `Feeds`, which says when any failed, and offers *Réessayer* in place of its form; move each screen to `Feeds` and do the same, the menu editor first
* variant follow-ups: per-variant photos · per-variant sold-out · incremental variant commands · drag-drop reorder (`docs/archive/DISH-VARIANTS-PLAN.md`)
* one small OO refactor, #11, left until something calls for it: a phone number checks nothing, and a format would need the same rule in the vendor app's two forms, ideally one phone type in place of PhoneNumber and ContactPhone (`docs/archive/OO-SMELL-AUDIT.md`)
* the vendor app's `Pricing` (`apps/vendor-frontend/src/app/catalogue/pricing.ts`), found on 2026-12-02, still in the shape Market Days left on 2026-11-28: `isFlat()` and `isSoldByVariant()` are type predicates its callers branch on (`add-item.ts`, `catalogue-list.ts`); each kind reads the api's `MarketPrice` with `typeof` rather than once into a kind of its own, as Market Days' `DishPrices` does; an abstract class with a protected hook where CLAUDE.md asks for an interface its kinds implement; `Variant` and `MarketRow` hand out their fields for callers to decide with; a flat dish answers `variants()` with none and its row's `variant()` with `null`; `marketPriceFrom` matches what the vendor typed to `marketRows` by position; the carte's `dès\n` layout newline lives in the model. First size it: turn on `eslint.config.mjs`'s rules against type predicates and `typeof` for `vendor-frontend` and count what they find; then refactor test-first, as Market Days was
* act on the frontend test-audit findings — vacuous tests, untested seams, customer-frontend coverage config (`docs/archive/VENDOR-FRONTEND-TEST-AUDIT.md` · `docs/archive/CUSTOMER-FRONTEND-TEST-AUDIT.md`)
* the event model, redrawn as Dilger draws one on 2026-11-22: confirm the defaults taken while building it, the order within each stage of `tools/event-model/story.mjs` first (`docs/EVENT-MODEL-PLAN.md`)
* the storefront's dish sheet and card, found on 2026-11-29: the drag that dismisses the sheet asks whether the device's main pointer is coarse rather than whether the drag came from a finger (`event.pointerType`), so a touchscreen laptop can't swipe it away; the carte's sheet, open on a dish the vendor deletes from their catalogue during a live market, says it is sold out for the day, which the carte, tied to no market, shouldn't say (rare: close it instead); the item card repeats its sold-out colours on the name and the price, inside a wrapper that looks redundant (check with screenshots before and after)
* mutation testing for the frontends: `stryker.conf.mjs` mutates `packages/**` only, so the apps are measured by hand with `tools/storefront-checks/mutate.py`. Spike Stryker on `vendor-frontend`: whether its vitest runner can drive Angular's unit-test builder; it would cover the TypeScript, not the templates' bindings, which stay with hand-written breaks
* the vendor app's facade fakes' name, open with the owner: they record the commands they receive, which CLAUDE.md names a `Spy…`; keep `Fake…` as ADR 0061 has them, rename them, or split each into a stub and a spy (`docs/PICK-UP-POLISH.md`)

## Deferred — trigger-gated (rationale: `docs/archive/DEFERRED.md`)

* `vendorIdFrom` validation — when a failure scenario justifies it
* client-supplied idempotency's general front gate — when a key supplied by a browser has no stream to name; Stripe's side effects are settled by ADR 0067, a stream keyed on the outside ID
* subscription as a publication requirement — when the first paid plan ships (context decisions taken: ADR 0048)
* scoped projection reset — when full-log replay gets slow or erasure volume gets user-visible
* orphan-checkpoint detection — if a checkpoint is ever renamed
* per-event dead-lettering — on the first real poison event (alert design ready: `docs/O11Y-PLAN.md`)
* lock-free appends — when appends stay above ~50/s or p99 append latency climbs; measured ceiling ~155/s at a 1.7 ms round trip (M6); design ready: a capped high-water mark
* per-type span attributes — evidence-gated, design ready (`docs/O11Y-PLAN.md`)
* OTel collector + tail-based sampling — until volume warrants
* a checkpoint conflict as an answer, not a throw — when a trigger is set on `subscription-poll-failed`: until then the conflict's failed poll span costs no alert, and `Subscriptions` asks its class (decided 2026-11-29, CLAUDE.md)
* ops transport for `rebuild` — slice 6 of `docs/ADMIN-PLAN.md`
