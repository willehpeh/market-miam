# Ordering — plan

Live client and every prospect: Market Miam unusable until customers can order. Decided 2026-10-04.

**Price:** ordering is part of the only package, 50 € HT/month (60 € TTC). The 15 € tier is dropped. No commission on orders. Decided 2026-10-24.

Work in progress lives on [`ordering-board/`](ordering-board/index.html), published as the `ordering-board`
static site (`render.yaml`): the board with its timeline, agreed rules and open questions, and the briefs
for the lawyer and the accountant, in French. The board is newer than this plan where they disagree, and a section marked
*Newer on the board* is kept here for history: read the board, the ADRs and the code for it.

## Scope

| In | Out |
|---|---|
| Same-day orders from a live market day's menu | Pre-orders before the market day |
| Paid online at order (no-shows already hurt vendors) | Pay at stand |
| Vendor confirms each order | Delivery (changes hygiene regime) |
| 6-digit collection code, typed by vendor | QR codes (slower for vendor) |
| *Remis sans code* escape hatch | Customer accounts |
| Customer PII shredded at end of day | Per-dish quantities (vendor refuses instead) |
| | Application fee — "no commission" holds |

## Flow

*Newer on the board:* its *Timeline* and *Steps 2 to 6, decided*. The two reasons below the steps live only here.

1. Customer picks dishes on storefront → Stripe Checkout. Card **authorised, not charged**.
2. Order appears on vendor live screen: number, dishes, status. **Never the code.**
3. Vendor confirms → capture → code to customer only (status page + email).
4. Vendor refuses, customer cancels, or 10 minutes pass (capped at `endTime`) → hold cancelled, nothing charged, customer emailed. Orders for a sold-out dish or a closed or ended day are refused automatically.
5. At stall: customer gives code, vendor types it → server matches day's open orders → *remis* → screen shows that order's dishes.
6. Lost code: vendor picks a paid order → *remis sans code*. Own event. Customer emailed immediately, so a false hand-over is visible to the real customer.
7. At day's `endTime`: unconfirmed holds cancelled; paid + uncollected = no-show, vendor keeps money, unless the vendor closed by hand and didn't reopen, which refunds them. The day's PII key is shredded at midnight.

Authorise-before-confirm, not confirm-then-pay: avoids customer returning to pay (no-show in small), blocks fake orders (bad card fails before vendor sees it).

Vendor never knows the code: stops pickups off a customer-visible tablet, and a vendor claiming "someone already collected it".

## Payment

*Newer on the board:* *Connect setup* for accounts, fees and payouts, *Steps 2 to 6, decided* for refunds, *Calls with no login* for the cap. The Checkout line lives only here.

- Stripe Connect, **Accounts v2, direct charges, Express Dashboard**; Stripe collects its fees from the vendor and covers negative balances (board, *Connect setup*). That combination is public preview: only account creation sends the preview version, the general release refuses it, and an account's dashboard is fixed for good; built on Express, new accounts move to the full Dashboard if the preview ends (board, Q14). Vendor = merchant of record; Stripe does KYC, payouts, disputes. Market Miam never holds funds → no DSP2 licence.
- Hosted Stripe Checkout, `capture_method: 'manual'`. 3DS, Apple/Google Pay, PCI SAQ A.
- Refunds only to the card, from the Express Dashboard, recorded from webhooks; disputes are their own events (board, *Steps 2 to 6, decided*).
- Fees 1.5% + 0.25 € per standard EEA card, 2.8% + 0.25 € premium, 20 € per dispute; vendor pays, Market Miam pays no Connect fees. First payout 7–14 days after the first payment, then 3 business days.
- **Order cap 119,99 €.** ≥120 € online contracts must be archived 10 years (L213-1, D213-1), breaking one-day retention.

## Engineering

### Domain / API

*Newer in ADRs 0066 to 0069 and the board's Step 1* for the context, the payment account and the webhooks; the code now carries the build.

- New context `packages/ordering` on shared event log (ADRs 0048, 0066), asking Market Days through narrow published queries, with the vendor's erasure the one event it consumes. Orders attach only to live days, whose stream exists (menu set) → no MarketDay materialisation (LIVE-MODE decision 50 trigger not fired).
- Payment port + in-memory fake; Stripe adapter over raw HTTP, its contract run against an HTTP fake on every push and the sandbox nightly (ADR 0069). Local webhooks via Stripe CLI.
- Payment account: its events, the webhook notices and the processor that reads them (board, *Step 1: the payment account*; ADR 0068): one per vendor, registered after publication, retired on erasure.
- Webhooks: verify signatures (`rawBody: true`); at-least-once → a stream keyed on the identity Stripe sends back, its first event the gate (ADR 0067). Account notices go through one processor, since their state goes both ways; payment events go direct to the order, which only moves forward.
- Order confirmed from webhook only, never from redirect.
- Per-day key, e.g. `${vendorId}:orders:${marketId}:${date}`, in Ordering's own key store (see Keys below).

| Sealed under day key | In clear |
|---|---|
| Email (from Checkout; no name, no phone) | Order number, dishes, amounts, times, status, Stripe IDs |
| Collection code | |

- Code: checked server-side; never in vendor read model or API; unique among the day's open orders; failed attempts limited per vendor per day and recorded.
- Only the email processor decrypts the email → no plaintext projection to clean.
- Cash-register closings (daily per market day, monthly, annual) + publisher attestation, for VAT-registered vendors (see Legal → Cash register).
- First scheduler in the API (interval or Render cron): confirmation timeout; key sweep.
- Shred at midnight, Paris time, on the market's date, **not at close** or `endTime`: close is by hand (ADR 0049), vendor can reopen until `endTime` (decision 50), and the end-of-market emails need the key (board, *Steps 2 to 6, decided*, 22 November 2026).

### Keys

`getOrCreateKeyFor` silently minted a new key after a `DELETE`-based shred, so a late PII write resurrected erased data. Two cases, two fixes:

| Key | Death date | Fix |
|---|---|---|
| Vendor (`${vendorId}`, `:legal`) | Arbitrary (erasure; legal key +5 years) | **Tombstone**: `shred` nulls the key material, keeps the row with `shredded_at`; `getOrCreateKeyFor` throws on it; `findKeyFor` → `null` → `SHREDDED` as now. Also a dated proof of erasure (RGPD art. 5(2)). **Shipped** with mentions légales slice 3, with `shred_after` + a daily `shredDue` sweep (ADR 0056 amendment) |
| Market day (Ordering) | Known at mint: midnight, Paris time, on the market's date (board, *5, the day's key*) | **Expiry rule, no tombstone**: `shred_after` stored at mint; minting a key already past expiry throws; a sweep soon after midnight (today's runs daily from the api's start) `DELETE`s expired rows. `MarketDayEndedError` guard still blocks first; the mint rule turns a guard failure into a loud error, not silent retention |

- Day keys live in **their own table** (e.g. `order_data_keys`): different lifecycle (bulk churn, ~78k rows/yr at 500 vendors) and different context (ADR 0048).
- Wiring: **stack a second `ShreddingEventStore`** for Ordering's event types (disjoint from Market Days'), with its own PII registry, its own `DataKeys` over that table, and a resolver `event → { subject, expiresAt }`. Static `KeyScopes` (type → scope) stays for Market Days.
- `DELETE` ≠ instant erasure: old row versions persist until VACUUM; PITR backups hold keys until the window rolls off. Policy B: "deleted at end of market day, gone from backups within N days".

### Live updates

Polling on both sides, web push for the vendor. No WebSockets: every client action (confirm, refuse, code) is a plain HTTP command.

| Page | Mechanism |
|---|---|
| Vendor, foreground | Poll ~5 s. Screen Wake Lock in live mode |
| Vendor, background / screen off | Web push on new order. Timers throttle and connections drop there, SSE included. iOS: installed PWA only, 16.4+ |
| Customer, order pending | Poll ~3–5 s, stop once settled. Email is the fallback |

Vendor latency is dominated by the vendor glancing at the screen, not by the poll interval.

- "Something changed" is an observable port in the frontend; the adapter is a timer now. SSE later = adapter swap, refetch code unchanged.
- Polls answer `304` when nothing changed: per vendor-day latest position held in memory, fed by each instance's LISTEN/NOTIFY (ADR 0030). No DB hit on most polls.

**At 500 vendors** (Saturday-noon estimate: ~400 live vendors at 5 s ≈ 80 req/s; ~2.2 orders/s × 3 min pending ≈ 400 customers at 3 s ≈ 130 req/s; ~200 req/s total, cheap reads):

| Pressure | Mitigation |
|---|---|
| Honeycomb volume: ~17M spans/day from polls vs a free tier of ~20M events/month (check plan) | Sample polls / don't trace `304`s. First thing to hurt |
| Serialized appends (ADR 0028): ~10 appends/s of order events under one global lock | Measured ceiling ~165/s at a 1.7 ms round trip (M6 baseline). Keep slow work out of processor transactions that append |
| Projection lag: one subscription catches up across all vendors | Measure in Honeycomb; stale list = lag |
| Email: ~3 per order, ~8 000 orders/h peak | Provider tier |
| Manual ops: refund queries, Stripe onboarding, DAC7, cash-register attestations | Not technical; plan for it |

SSE trigger: Honeycomb volume or Render bill. Then poke-only + HTTP refetch, mirroring ADR 0030. `EventSource` can't send `Authorization` (Auth0 bearer) → fetch-based SSE client or cookie, not a token in the URL (leaks to logs). Heartbeat ~30 s.

### Vendor app

Phone-first, as today: many vendors have no tablet, and the phone lives in a pocket at the stall, so pushes are the main channel. Decided 2026-10-31:

- Market-day screen: two tabs, *Commandes* by default and *Plats*, one tap per dish to mark it sold out. Back to *Commandes* whenever the app returns to the foreground; a new order raises a count and a push, and never switches tab on its own, so nothing moves under the vendor's thumb.
- Onboarding: today's setup checklist in two phases. Phase 1 unchanged up to publication. Phase 2, *Prendre des commandes*: connect Stripe, install the app, allow notifications, wait for Stripe's checks, then ordering opens. No steering from one step to the next, so nobody is pushed towards photos they don't have yet. Vendors already published, the live client among them, see only phase 2.
- Installable app (manifest + service worker): pushes on an iPhone need it, iOS 16.4+; Chrome on Android doesn't.
- Stripe onboarding after publication: the storefront goes live with its legal identity and terms, so Stripe's website check has a site to read, and ordering opens once the account can take payments (board R4). The live client connects Stripe the same way. The prefill leaves the vendor's browser as a Stripe account token (board R3).
- Mentions légales changed: prompt the vendor to update Stripe through an Express Dashboard login link (board, *Step 1*).
- Live order list: number, dishes, status; confirm / refuse.
- Code input; *remis sans code* per order.
- *Open my Stripe*: a single-use Express Dashboard login link, made per visit (board, *Connect setup*).
- Pushes (see Live updates): a new order, a customer's cancel, a refused capture (also marked on the order), a disabled payment account (also a banner on the live screen). Email backup for new orders (board, *Steps 2 to 6, decided*).
- Pause ordering during a rush: for a set time, with a default, or until resumed.

Draft wireframes, lo-fi, 2026-10-31, not yet agreed: [`design/vendor-app-wireframes.html`](design/vendor-app-wireframes.html) (font inlined), rendered as [`1-commandes`](design/vendor-app-wireframes-1-commandes.png) · [`2-plats`](design/vendor-app-wireframes-2-plats.png) · [`3-code`](design/vendor-app-wireframes-3-code.png) · [`4-pause`](design/vendor-app-wireframes-4-pause.png) · [`5-bandeaux`](design/vendor-app-wireframes-5-bandeaux.png) · [`6-phase-1`](design/vendor-app-wireframes-6-phase-1.png) · [`7-phase-2`](design/vendor-app-wireframes-7-phase-2.png). Choices they make that nothing above decides: *Saisir un code* at the foot of both tabs; one keypad for every order, with 4-digit codes; the pause's default of 15 minutes, in steps of 5; while paused, the banner's *Reprendre* in place of the header's *Pause*. What the vendor does after *Paiement refusé* waits on Q5. Not drawn: the warning before closing with paid orders uncollected, the iPhone install guide, the pushes.

### Storefront (`customer-frontend`)

- Basket, Checkout redirect, order-status page behind unguessable link (live updates, shows code).
  Wireframes of the basket, lo-fi, their third draft agreed for slice 1 on 2026-11-29: [`design/storefront-basket-wireframes.html`](design/storefront-basket-wireframes.html) (font inlined), rendered as `design/storefront-basket-wireframes-01-vitrine.png` to `-13-vide.png`. Decided: a dish is added only from its sheet; on 2026-11-29, slice 1's choices: no message on adding, a floating basket button with the number of dishes and the total, nothing new before the market opens, and the basket as a page of its own, led back from by the storefront's own header, empty when opened directly; and copy that agrees with no dish's name. The page lists the choices still open, each decided with its behaviour; the copy before *Commander* waits on the lawyer's A1.
- Allergens per dish (INCO 1169/2011 art. 14).
- Per-vendor CGV page; prices TTC.

### Infrastructure

- Stripe platform account: open.
- Transactional email: **Brevo** (French, EU-hosted; free tier 300 emails/day, about 75 orders), decided 2026-10-31, with its DPA. Set up the same day: a retention rule keeps transactional logs and email previews 30 days (otherwise forever), and it already sends the vendor login emails as Auth0's email provider, which come out of the same 300 a day. Its logs keep addresses past the shred, so policy B names it; policy A names it for the login emails (C4). Emails carry only the status link, the code where needed and a status line.
- Render Postgres backups + PITR: losing the DB = money taken with no order.
- Payment-failure alert — both Honeycomb triggers already used.
- Mobile signal at clients' markets: confirm and code check need network.

### Website

Holding page live (`9e054a0`, `WEBSITE-PLAN.md`). Rebuild around ordering once shipped. Pricing promise dropped: live client co-designed pricing, has a year free.

## Legal (lawyer + accountant)

*Newer on the board:* the briefs for the lawyer (`avocat.html`) and the accountant (`expert-comptable.html`).

Prerequisite: `MENTIONS-LEGALES-PLAN.md` slices 3–9 (vendor identity + médiateur on page).

| Area | Point |
|---|---|
| Consumer (vendor = seller) | Distance contract (L221-1). CGV template from Market Miam: charge captured on confirmation; no withdrawal for perishables (L221-28 4°); confirmation email = durable medium (L221-13) |
| No-show clause | Typed code proves collection; *remis sans code* is weaker; no entry does **not** prove the customer never came. Word clause accordingly |
| P2B Reg. 2019/1150 | Vendor terms need specific clauses |
| DSA | Marketplace duties (arts. 29–32) likely exempt for micro-enterprise — confirm |
| DAC7 | Seller due diligence + annual DGFiP reporting; sellers <30 sales and <2 000 €/yr excluded from reporting. An *entrepreneur individuel* is likely an individual seller: date of birth + personal tax number (possibly the *numéro fiscal*, not SIRET) beyond `VendorLegalIdentityProvided` v1. Add as a new event version when Ordering lands |
| Customer CGU | Platform terms, separate from vendor CGV |
| Insurance | RC pro for Market Miam as intermediary |
| RGPD | New art. 30 entry for orders. Rewrite policy B: state exactly what survives shred and what Stripe, Brevo (30 days), Honeycomb (IPs, 60 days) and backups keep. Not "all deleted at end of day" |
| Cash register (art. 286 I 3° bis CGI) | See below |
| E-reporting | Reaches micro-entreprises Sept 2027. Not urgent |
| Pseudonymity | After shred, order records + Stripe IDs remain: pseudonymous, not anonymous |

### Cash register

Per `BOI-TVA-DECLA-30-10-30` (version of 2025-10-01), checked 2026-10-04:

| § | Rule | Effect |
|---|---|---|
| 25 | Franchise-en-base vendors exempt | No obligation for them |
| 30 | Payment providers (L521-1 CMF) excluded; online systems in scope | Stripe excluded, Market Miam likely in scope for VAT-registered vendors |
| 35 | Exempt if *all* payments for *all* sales go via a credit institution | Unusable: vendors also take cash at the stall |
| 290 | Publisher supplies proof; vendor holds it | Market Miam supplies it |

- Publisher self-attestation restored from 2026-02-21 (loi 2026-103 art. 125; `ACTU-2026-00073`), after loi 2025-127 art. 43 removed it. Market Miam can issue attestations (template `BOI-LETTRE-000242`) — no NF525 needed.
- For VAT-registered vendors: order/payment data must be inaltérable, sécurisé, conservé, archivé (ISCA), with daily, monthly and annual closings.
- Fit: append-only event log covers inaltérabilité; a market day is the daily closing. Secured data (receipt no., timestamp, TTC total, item lines, payment data) excludes the customer email, so the shred design holds.
- No *rescrit de portée générale* on caisse found via search (not exhaustive). Accountant to confirm.

## Open

- Code attempts before lockout; lockout length.

## Order of work

1. Lawyer + accountant: cash register (confirm scope + self-attestation route), DAC7, CGV + no-show clause, CGU, P2B, policy B, and a full read of every text already online, none of them reviewed yet (brief E1).
2. Stripe platform account (open); test onboarding with live client.
3. Finish mentions légales and add allergens: both deployed 2026-10-13. Each rollout still waits on the live client (`MENTIONS-LEGALES-PLAN.md` slice 8, `ALLERGENS-PLAN.md` slice 4).
4. Key tombstones for vendor keys: done with mentions légales slice 3 (`21a993e`).
5. Ordering context: payment port, webhooks, idempotency gate (designed for step 1 in ADRs 0066–0069), day-key store + expiry, code check, scheduler.
6. Vendor app: onboarding, live order list, code input, *remis sans code*.
7. Storefront: basket, Checkout, status page; email provider.
8. Website rebuilt around ordering.
9. Check signal at markets; pilot with real cards, small amounts.
