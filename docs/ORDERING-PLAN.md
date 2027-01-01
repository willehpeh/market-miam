# Ordering — plan

Live client and every prospect: Market Miam unusable until customers can order. Decided 2026-10-04.

**Price:** ordering is part of the only package, 50 € HT/month (60 € TTC). The 15 € tier is dropped. No commission on orders; Stripe's fees on a vendor's payments are the vendor's. Decided 2026-10-24.

This plan holds the ordering design that stays: the rules, the order's flow, the Stripe Connect setup and the
questions open with outsiders, each with what was decided, when and why, never how. A decision about a behaviour
still to build lives in the backlog item it shapes (`NEXT_BEHAVIOURS.md`),
and in an ADR when it is hard to reverse or crosses contexts; the code and its specs carry the build. A decision
here is a default, not a fence: when building shows something new, it goes back to the owner.

The ordering board, event-stormed from 2026-10-24, held the rules, the timeline and the open questions until
2026-11-29, when it was retired into this plan. Its folder, `ordering-board/`, still publishes the documents for
outside readers as the `ordering-board` static site (`render.yaml`): see *Legal*.

## Scope

| In | Out |
|---|---|
| Same-day orders from a live market day's menu | Pre-orders before the market day |
| Paid online at order (no-shows already hurt vendors) | Pay at stand |
| Vendor confirms each order | Delivery (changes hygiene regime) |
| 6-digit collection code, typed by vendor, shown and typed in three pairs, *12 34 56* (2026-12-13) | QR codes (slower for vendor) |
| *Remis sans code* escape hatch | Customer accounts |
| Customer PII shredded at end of day | Per-dish quantities (the vendor marks the dish sold out instead) |
| | Application fee — "no commission" holds |

## Rules

Agreed on 2026-10-24 and amended on 2026-10-31. The backlog, the ADRs and the briefs cite them by number.

### R1. Nothing is recorded before Stripe holds the card

Placing an order only opens a Checkout page. Our first event is the webhook saying the card is held. Anonymous
traffic never touches the append lock (ADR 0028). An abandoned checkout exists only in Stripe's dashboard.

One exception: a customer cancelling an order that still waits for the vendor, from its status link. Cancels can't
outnumber held orders.

Saturday noon is about 10 writes a second. The measured ceiling is about 165 a second at a 1.7 ms round trip to
the database (finding M6).

### R2. Processors call Stripe; webhooks record the outcome

A processor reacts to one of our events, calls Stripe, and writes nothing. Stripe's outcomes enter our log only
through webhooks: checkout, capture, cancellation, refund. The append lock never waits on Stripe. A payment carries
its order's ID and market day in its metadata, set at checkout, so each payment webhook finds its order; the
customer's name and the terms of sale stay on the Checkout Session alone, and the vendor's Express Dashboard shows
no payment's metadata (checked 2026-12-14). A payment event naming no order, as the sandbox's payments from before
payments carried their order do, is answered and recorded on its trace, recording nothing in the log. Every
payment webhook's record is dated by the event's `created`, when Stripe sent it, so a webhook delivered late doesn't lengthen the vendor's 10
minutes (2026-12-15).

A checkout uses the order's ID as its idempotency key and an account's creation the registration's, so a retry
cannot act twice. Account creation is a v2 call: a retry returns the account already made while the account token
lives, an hour; after that it answers `token_expired`, so on a token error the Stripe adapter looks for the account by
its registration ID before answering that Stripe refused. Failed work is finished, not repeated. Captures,
cancellations and refunds are v1 calls, where a key keeps its first answer for 24 hours, even an error or a 500 (ADR
0068): each try goes under a key of its own, the payment's ID then a random part, and is safe by the payment's state,
Stripe refusing what is already done, six calls at once included (sandbox, 2026-12-30). A payment already captured,
a hold already released and a payment already refunded in full are done, whoever did it. A refused account creation
is recorded through a command (*Step 1: the payment account*); a capture the bank declines, or whose authorization expired, is
recorded by its processor, the one exception to this rule (*R2 on capture*); a capture, cancellation or refund
refused for another cause fails, and its event is set aside for the operator after seven tries (ADR 0082), the payment's fate reaching
the log by its own webhook (Q5): for a hold released when its capture was wanted, a payment taken when its release
was, or a payment disputed, the operator dismisses it.

Account webhooks carry no state. Each records a notice, and a processor fetches the account before dispatching a
command: that command's write waits on Stripe, the append lock does not (*Step 1: the payment account*; ADR 0067).

#### R2 on capture

*Order accepted* (the vendor's tap, a write) → whenever an order is accepted, a processor captures its payment
(no write) → Stripe captures the hold → *payment taken* (webhook, a write) → whenever the payment is taken, a
processor sends the customer their code.

Q6, decided 2026-10-31: the vendor prepares as soon as they accept, without waiting for *payment taken*, which
usually shows 5 to 10 seconds later. A capture Stripe answers with `card_declined`, `charge_expired_for_capture` or
`capture_charge_authorization_expired` leaves the order unpaid at once (2027-01-01): the processor records *capture
refused* itself, no webhook reporting it (Q5), the order is *left unpaid*, its hold released, the customer told on
the status page and by email, never why the bank refused, and the vendor shown the alert of an order fallen
through, not to prepare, until dismissed. A payment that still arrives is refunded. Any other refused capture is set
aside and alerts the operator (ADR 0082), so a fault in a request cannot end every order. *Remis sans code* is refused for an order whose payment isn't taken: only a paid order has a code to
lose.

### R3. Stripe onboarding is prefilled from the mentions légales

We create the vendor's Stripe account with what we already hold: business type, legal name, address, SIREN and
contacts from the mentions légales, name and URL from the storefront, the caterer activity code. Stripe asks only for
the rest: IBAN, a société's legal representative and owners, an entrepreneur individuel's name, date of birth and
ID. An account token can't carry the legal representative, so Stripe asks for them on its page; the token leaves out
the TVA number, which Stripe doesn't ask for (found in the sandbox and decided 2026-12-12). The vendor confirms what we prefilled and can edit it before accepting Stripe's terms. A vendor
who already has a Stripe account can reuse its verified details instead (networked onboarding), and those override
ours.

Prefilling is one shot. Once the first onboarding link exists, we can no longer read or write the account's
verification details; later changes go through the vendor's Express Dashboard (*Step 1: the payment account*, Q9).
The live client fills in their mentions légales first.

French platforms must use account tokens. The vendor app sends the prefill from the vendor's browser straight to
Stripe's API with the publishable key, and only the single-use token reaches our API; the account is created from it.
Stripe.js is left out: it makes only v1 tokens, which a v2 account refuses (found and decided 2026-12-12). The token carries no acceptance of Stripe's terms: Stripe collects the requirements on our setup, so it
refuses an acceptance made on the vendor's behalf (`tos_acceptance_on_behalf_not_allowed`, found in the sandbox 2026-11-15), and
the vendor accepts them on Stripe's onboarding page. The account itself is created with the storefront's home as its
business URL, so Stripe checks the storefront rather than a site the vendor might type, one product description for
every vendor and the activity code 5811 (caterers), none of them personal data; the support phone is left to
Stripe's form (decided 2026-12-13); Stripe's live review takes a storefront on Market Miam's domain as the business URL, the vendor needing no domain of their own, if it is public and specific to that vendor, with their name, what they sell, their contact details and their terms; a generic home page or a placeholder would not do (a person at Stripe support, 2026-12-28). The token carries the mentions légales' address in parts, a company's as its business address and an individual's as their own, so Stripe asks for none of it (found in the sandbox 2026-12-13), and the Connect Stripe screen names it, with the storefront's link, among what we send. Sending the prefill to Stripe is a line for the vendor-space
privacy policy (brief C2). Read
[Account tokens](https://docs.stripe.com/connect/account-tokens).

### R4. A storefront takes orders only while its Stripe account can take payments

Every order checks the account: only `active` card payments let it through. Until then, and whenever the account
stops taking payments, the storefront stays up and ordering pauses (*Step 1: the payment account*, Q11).

Publication no longer waits for Stripe (2026-10-31). A storefront goes live with its legal identity and terms, so
Stripe's website check has a site to read, and the vendor connects Stripe afterwards. Setup order: mentions
légales, publish, Stripe. The live client connects Stripe like any vendor.

## Flow

Event-stormed with Stripe Connect first, the timeline agreed as a first pass on 2026-10-24. Step 1, vendor
onboarding, is decided down to the payment account's events (Q1, 2026-10-31), save the lawyer's Q10; its build went into ADRs 0066 to 0069 on
2026-11-15: the context and its contract with Market Days, Stripe's notices, the payment account, and how the
Stripe adapter is tested. Steps 2 to 6 were stormed at sticky-note level on 2026-10-31, and added to while building.

Events in italics; *whenever X, then Y* is a policy; Stripe's outcomes are recorded from its webhooks (R2).

| Step | Who | What happens | Stripe's part | Rules, questions |
|---|---|---|---|---|
| 1 | Vendor, once | The vendor connects Stripe: *Stripe account connected and able to take payments* (*Step 1: the payment account*, below) | Account onboarding · account status updates | R3, R4, Q10 |
| 2 | Customer · vendor | The customer picks dishes on the storefront and goes to Stripe Checkout: the card is **authorised, not charged**, and *order placed*, card held, comes from Stripe's webhook. Whenever an order arrives for a sold-out dish, or for a closed or ended day, refuse it. The order appears on the vendor's live screen: number, dishes, status, **never the code**. *Online orders paused*, for a set time or until *resumed*, held in Market Days | Checkout | R1 |
| 3a | Vendor | *Order accepted* → the hold captured → *payment taken*, from Stripe's webhook; or *capture refused* → *order left unpaid*, from the processor. Whenever the payment is taken, send the customer their code, to them only: status page and email (*R2 on capture*) | Capture the hold | R2, Q5 |
| 3b | Vendor · customer · clock | *Order refused for a dish sold out* (ADR 0085), *cancelled by the customer*, or *no answer within 15 minutes*, capped at the day's end time: the hold is cancelled, nothing charged, the customer emailed; *hold released*, from Stripe's webhook. Whenever the payment account is disabled, refuse its held orders | Cancel the hold | R1, R2, R4 |
| 4 | Vendor | At the stall the customer gives the code and the vendor types it; the server matches it against the day's paid orders: *order collected*, and the screen shows that order's dishes. A lost code: the vendor picks a paid order, *order collected without the code*, its own event, and the customer is emailed at once, so a false hand-over is visible to the real customer | — | Q7 |
| 5 | Clock, at the day's end time | *Market day ended*. *Remaining holds released*, from Stripe's webhook. *No-show*: paid, never collected, and the vendor keeps the money. Whenever a day closed by hand ends without reopening, refund its paid orders not collected instead. *The day's customer details erased*: its key shredded at midnight, Paris time (*5, the day's key*) | Cancel the remaining holds · refunds | R2 |
| 6 | Vendor · the customer's bank, afterwards | *Payment refunded*, to the card, from Stripe's webhook, or *refund failed*; whenever a refund in full reaches an order not yet collected, *order refunded in full*, ending it. *Payment disputed*, then the dispute won or lost, from Stripe's webhook, a dispute before collection ending the order | Refunds in the Express Dashboard · disputes | K6 |

Authorise-before-confirm, not confirm-then-pay: avoids customer returning to pay (no-show in small), blocks fake orders (bad card fails before vendor sees it).

Vendor never knows the code: stops pickups off a customer-visible tablet, and a vendor claiming "someone already collected it".

### Step 1: the payment account

**What we keep** (Q1, decided 2026-10-31). We store what our rules decide on and read nothing else from Stripe:
the vendor sees Stripe's details on Stripe's own screens, through the onboarding link or the Express Dashboard
login link. When Stripe is down, only those links fail.

*Registration started*, carrying an account token (the vendor's tap, a write) → whenever a registration starts,
create the Stripe account from its token (a processor, no write) → Stripe creates the account, or refuses it →
*Stripe's notice received* (webhook, a write) → whenever a notice arrives, fetch the account and record what
changed (a processor, a command).

| Event | Carries | When |
|---|---|---|
| `PaymentAccountRegistrationStarted` | Registration ID, account token | The vendor taps *Connect Stripe*. Refused while a registration is open or an account exists, so a double tap makes one account |
| `PaymentAccountRegistrationFailed` | Registration ID | Stripe refuses the creation for good: a 4xx with its code, read by support in Stripe's request logs; our own code waits for a failure the vendor can fix themselves, which the screen would word differently (decided 2026-12-12). A used or expired token counts only once no account was created for the registration. A timeout, a 5xx or a 429 is retried with the same key, never counted as a refusal, or a lost success would let the next tap make a second account (ADR 0068). The vendor can try again |
| `PaymentAccountUpdateDetected` | Stripe's event ID, account ID | Every account webhook whose related object is an account (2026-12-21: a person's or an onboarding link's event is answered and recorded nowhere), before anything else happens, on a stream of its own named after Stripe's event: a replay finds it taken and records nothing (ADR 0067). Internal to Ordering |
| `PaymentAccountRegistrationConfirmed` | Stripe account ID | A notice confirms the account, which ends the registration |
| `PaymentAccountEnabled` | Nothing more | Card payments become `active`, the only status that lets an order through (R4). The first time, onboarding is done |
| `PaymentAccountDisabled` | Nothing more | Card payments stop being `active`, having been. Before their first activation, `restricted` only means onboarding isn't finished, and records nothing. Orders stop whatever the reason, and the vendor finds what Stripe wants on Stripe's own screens. A code joins when the vendor app needs to tell a stop the vendor can fix from one they can't, and Stripe has shown both: so far only information due |
| `PaymentAccountIssueDetected` | Stripe's deadline | Stripe wants information from an enabled account by a deadline, before it restricts it. During onboarding everything is due, and records nothing. One open at a time. Payouts are Stripe's to tell the vendor about, by email and on their dashboard: orders don't depend on them. A code joins when the vendor app needs to tell kinds of issue apart |
| `PaymentAccountIssueResolved` | Nothing more | The account is back in order |
| `PaymentAccountDetailsAwaited` | Nothing more | Stripe asks the vendor for details again, after they had given all it asked. An account Stripe has just opened awaits them already, and records nothing |
| `PaymentAccountDetailsProvided` | Nothing more | Nothing Stripe asks for awaits the vendor any more; what is left, Stripe checks |
| `PaymentAccountRetired` | Stripe account ID, when | The vendor is erased. Registration is refused from then on and every notice ignored; the Stripe account stays open in Stripe (ADR 0068) |

- **Codes and notices.** Codes go in the events, messages in the vendor app. The webhook adapter translates
  Stripe's statuses into our codes, so the domain never sees Stripe's words. Accounts v2 sends thin events, so
  every account webhook means the same thing: something changed. The processor fetches the account, naming the
  merchant configuration and the requirements in `include`, and dispatches a command; a repeated webhook records
  nothing. It reads notices in log order, and ADR 0036 lets one instance commit each, so a stale fetch never lands
  after a fresher one. It records one fact at a time, only when it changed, and only for the vendor's current
  account (ADRs 0067 and 0068).
- **Creation, and when it stalls.** The create call uses the registration ID as its idempotency key and puts the
  vendor ID in the account's metadata, so the confirming notice finds the vendor. The registration screen says to
  get in touch if nothing happens within 10 minutes; we then check Stripe's dashboard and resend the notice,
  possible for 15 days. A stalled processor trips the stuck-subscription alert first. Payouts stay in Stripe. On
  erasure the account is retired and left open in Stripe, where money and disputes can still reach it; the vendor
  signs in to it at Stripe's own login (ADR 0068). Read
  [Account event types](https://docs.stripe.com/api/v2/core/accounts/event-types),
  [How events work](https://docs.stripe.com/event-destinations),
  [Handle verification](https://docs.stripe.com/connect/handling-api-verification),
  [Verification updates](https://docs.stripe.com/connect/handle-verification-updates).
- **Sandbox, 2026-11-18**: an account created from a token on our setup, then taken through Stripe's test
  onboarding by hand, since the onboarding stops a headless browser with a captcha. Creation sent six notices
  within five seconds, `v2.core.account.created` among them, so the confirming notice comes at once. A new
  account's card payments read `restricted`, `requirements_past_due`: every onboarding field is a requirement
  already past due. They turned `active` when onboarding ended, with no status between, the test data verifying at
  once; payouts, `stripe_balance.payouts`, moved with them. The whole onboarding sent 24 notices, all but four
  about the identity, defaults, configuration or requirements changing as each page was saved; two facts came of
  them, confirmed and enabled. The accounts destination need only send `v2.core.account.created`,
  `[configuration.merchant].capability_status_updated`, `[requirements].updated` and `v2.core.account.closed`, the one
  event Stripe records when an account closes (sandbox, 2026-12-30). Stripe refuses `example.com`
  as a business website; a vendor's is their storefront, which the account token can prefill.
- **When the account stops taking payments** (Q11, decided 2026-10-31): the storefront stays up and takes no new
  orders. Held orders are withdrawn and their holds released (2026-12-13: withdrawn, not refused, as the vendor didn't
  refuse; a payment completing after is not placed). An accepted order whose capture Stripe then refuses
  is left unpaid, or set aside for the operator, as *R2 on capture* says. The vendor sees a banner on the live screen, and a push when the
  vendor app is installed on the Home Screen: iPadOS 16.4 or later, with a web app manifest and a service worker
  the app doesn't have yet.
- **Our legal identity and Stripe's** (Q9, decided 2026-10-31). We can't read the account's identity once the first
  onboarding link exists, so Stripe does the checking: the account's business URL is the storefront, and Stripe
  compares the site, mentions légales included, with the account. A Stripe account in another entity's name breaks
  the vendor terms (`ordering-board/conditions-traiteurs.html`, article 9). A change to the mentions légales
  after connecting raises no prompt: when it matters to Stripe, Stripe asks for information, which phase 2's
  *Connecter Stripe* shows as in progress, leading back to Stripe's form; *Mon Stripe* opens the Express
  Dashboard, where the vendor can edit their business details (decided 2026-12-13). Stripe wants contact details, a refund policy and terms on the site by the time the
  vendor sells, so the vendor's CGV (brief A1) are on the path to every vendor's first payment. Read
  [Business website](https://support.stripe.com/questions/business-website-for-account-activation-faq),
  [Express Dashboard](https://docs.stripe.com/connect/express-dashboard).

### Steps 2 to 6, decided

Stormed on 2026-10-31, at sticky-note level, and added to while building. The backlog cites each row by its label.

| Step | Decided |
|---|---|
| 2 | An order for a sold-out dish, or for a day closed or ended while the customer was in Checkout, is refused automatically. An order is never partly filled, so one sold-out dish refuses it whole. A dish marked sold out also refuses every order still awaiting an answer that contains it, the only way a vendor refuses one (2026-12-31, ADR 0085) |
| 2, rush | The vendor can pause new orders without closing the day, for a set time with a default on the screen, or until they resume. A timed pause records when it ends and needs no timer; only a pause until resumed needs *Online orders resumed*. An order whose Checkout began before the pause still goes through. The pause is Ordering's, on a stream of its own per vendor's market day, read by Checkout beside the book and by the screens from Ordering; Checkout refuses with a reason of its own, `paused` (2026-12-20, ADR 0067). In the vendor app, *Pause* sits in the live screen's header while the day takes orders: 15 minutes by default, in steps of 5, up to the day's end time, a rush rarely needing more and a forgotten pause costing little; the banner says until when, beside blocked payments too, and a timed pause's banner goes on the phone's clock (2026-12-18, live-mode decision 77). A pause can be set before the market opens, from the live screen's menu, as a late opening: a timed one counts from the opening time, 15 minutes meaning opening + 15, and one until resumed means the vendor opens orders by hand; its banner offers to modify it before the market opens and to open orders at once after, the day's pause saying when it was set so the two are told apart. A third length, to the day's end, stops orders for the rest of the market, the server working out the instant; the vendor can still resume. The storefront then says online orders are over and that the stall is still at the market, from the pause's end and the market's, with no event of its own (2026-12-31) |
| 2, when | Orders are taken while the market trades, its hours by the clock, not before it opens: an order at 6 a.m. for an 8 a.m. market would time out while the vendor sets up. Opening earlier can come if vendors ask (2026-11-15). Before opening, Checkout refuses with a reason of its own, not yet open, kept apart from a day the vendor closed (2026-11-26). An order is for today, by the server's clock; the customer sends no date (2026-11-27). A vendor running late pushes the start back with a pause set before the opening (*2, rush*); orders opening only once the vendor arrives was rejected, a vendor who forgets taking no orders all day (2026-12-31) |
| 2, price | Checkout prices the order from Market Days' menu at that moment; the order then records what Stripe holds, so a price changed in between never reaches it (2026-11-15). Market Days answers what is on sale now and at the price the storefront shows, in one answer, so the page charges what the customer saw (2026-11-26) |
| 2, Checkout | A Checkout page lives 30 minutes, the least Stripe allows. An order refused after its hold then comes only from a page opened in the day's last 30 minutes, and a pause lets through at most 30 minutes of pages begun before it (2026-11-22) |
| 2, identity | An order's ID is ours, made when the customer taps pay and recorded nowhere before the hold (R1). Stripe carries it back on every event about the order, refunds and disputes included; a payment without it is not ours (2026-11-22) |
| 2, checks | Every check runs before Checkout opens. After the hold, a day closed or ended, or a dish sold out or taken off the menu, refuses the order. So does a day the vendor is no longer scheduled on, which only a schedule cancelled or changed while the customer pays can cause: it refuses as closed, so the hold is released and the customer told, rather than the webhook failing until the hold expires (2026-11-25). A closed day is the reason before a sold-out dish, and a dish taken off the menu counts as sold out for now, as does a variant the dish no longer offers when Checkout opens (2026-11-27), and a variant sold out on its own, while another of the dish sells (2026-12-14, ADR 0033). After the hold, a variant is checked as a dish is: one sold out on its own or no longer offered refuses the order as sold out, and one renamed still sells, Ordering naming a variant by its ID (2026-12-14, ADR 0033). The pause isn't asked again, nor is the account: refusing a disabled account's held orders covers it (2026-11-22) |
| 3a, 3b | The vendor has 15 minutes to accept, capped at the day's end time (Q3; 10 until 2026-12-24, lengthened because a request can reach the vendor late). The customer can cancel until the vendor's acceptance reaches us, the one anonymous write (R1). The vendor's screen waits a few seconds before sending an acceptance, so a mistaken tap can be undone; until it arrives, the customer can still cancel. Built on the day's book (2026-12-13, ADR 0067): one event per way an order ends, refused for a dish sold out (ADR 0085), cancelled or expired; an answer after the deadline refused as an expired order; the whole hold captured, never part of it; the hold released when an order ends unpaid or isn't placed, and a hold Stripe releases ending an order still open; a payment captured by hand on an order not accepted refunded, the order ended; a disabled account's orders awaiting an answer withdrawn; the code given only to an accepted order's payment, unique across the day's book; a receipt worked out from the order's lines, once paid (ADR 0074). The vendor answers on the live screen (2026-12-16): each answer held 5 seconds, then sent, an accept showing at once as a ticket on the counter board (2026-12-24); an answer the api took or refused shown as it said until the list agrees; an order cancelled or expired greyed until the vendor dismisses it; each order saying when it was received and must be answered by, then when it was accepted, cancelled or handed over (2026-12-17); the deadline urgent in its last 3 minutes, by the phone's clock (2026-12-18); an order ended by Stripe or the payment account greyed in place, saying why; once the account stops taking payments, the screen keeps the day's orders under a banner while it lists any, paid ones still to hand over (2026-12-18) |
| 4 | Built on the day's book (2026-12-13, ADR 0067): a code entered answers the order it collects, one already collected, or none, a mismatch recorded without its digits and never capped; a paid order collected without its code is its own event; an order not paid can't be collected. Typing the code collects the order in one step, answering its number and lines, never its code; at most 20 entries a minute per vendor (2026-12-16). The vendor hands a paid order over without its code from the live screen (2026-12-17): asked first, the order named with its dishes and the vendor told the customer is emailed (2026-12-19); the order moved at once into a folded group of those handed over, and put back with an alert if the send fails; that group newest first, by the time handed over (2026-12-17). The code is typed on an on-screen keypad in a sheet over the live screen, sent at its sixth digit; the sheet stays open, showing the order found and what to do, a refused one with why (2026-12-18), and clears the digits of any code not accepted (2026-12-24) |
| 5 | If a day closed by hand ends without reopening, its paid orders not collected are refunded at the end time instead of becoming no-shows: the vendor chose to leave early. Orders awaiting an answer are refused when the vendor closes, their holds released, and reopening doesn't bring them back (2026-12-05). Built on the day's book (2026-12-14) and in the api (2026-12-16, ADR 0067). The vendor app closes the stand, and changes a market's schedule, only once today's list there is clear, no order awaiting an answer or a hand-over; it says which orders, and offers the vendor's Stripe to refund one they cannot hand over: no sheet, and no customer refunded for being late by a vendor packing up early (2026-12-18, in place of a confirmation) |
| 5, erasure | A vendor erased with orders in flight: their holds are released, paid orders not yet collected refunded at once, and customers emailed as usual, their day's key living until the day ends. The admin app may warn the operator, never block (2026-11-15) |
| 5, the day's key | The customer’s email is encrypted under the day’s key, which lives until midnight, Paris time, on the market's date, so every end-of-market email goes out while it does; policy B says midnight. An order not placed during its day keeps the email under the key, and its customer is emailed; one not placed after midnight records none, and the customer learns it from the status page (2026-12-19). A refund made on a later day sends no email of ours: Stripe's receipt, if it sends one, is the customer's (to check) (2026-11-22) |
| 6 | Refunds go only to the card, never in cash, and start from the Express Dashboard for now (Q8). Each is recorded from Stripe's webhook with its amount, partial ones included, and a failed one too; the amount captured is recorded on the payment. A refund in full of an order not yet collected ends it: the vendor cancelled the sale. A dispute is not a refund: it gets its own events, opened then won or lost, only when money moves; one opened before collection ends the order for good. Built on the day's book (2026-12-14, ADR 0067). A refund is recorded once Stripe shows it gone through, one failed since included, and its failure once Stripe shows it failed; a dispute when its funds are withdrawn, then won or lost when it closes, an inquiry closed recording nothing (2026-12-15). How both enter the closings and VAT is the accountant's K6 |
| Payouts | Nothing of ours reacts to a payout, so it left the timeline; the vendor follows payouts in the Express Dashboard |
| Customer emails | Order received, with the status link, built 2026-12-19 (ADR 0078) · ended unpaid, one email for every reason (a dish sold out, named, closed, no answer in time, cancelled by them, withdrawn, its hold released, not placed), built 2026-12-19 (ADR 0078) · paid, with the code, built 2026-12-19 (ADR 0078) · handed over without the code, so a false hand-over shows, and the no-show, its fact alone until the lawyer words the clause (A1), each replied to the stall, built 2026-12-19 (ADR 0078); a hand-over with the code sends no email of its own · the receipt when the sale ends, on a hand-over, with the code or without, and on the no-show at the day's end, its own email beside theirs: the seller as Vendors holds it at the send, the order's number with the market's date, the lines, the total and the VAT by rate or the art. 293 B mention, none once the vendor is erased, built 2026-12-21 (ADRs 0074, 0078) · each refund that goes through, with its amount, as the order refunded when it ended the order, built 2026-12-19 (ADR 0078); a refund of an order not placed sends nothing. Disputes send nothing: the customer's bank handles them |
| Vendor pushes | Every order to answer is emailed to the vendor's legal contact, with its number, total, answer-by time and the live screen, built 2026-12-21 (ADR 0078); the pushes wait for the pilot, the order sound standing in (*Live updates*; `NEXT_BEHAVIOURS.md`, *Held for a trigger*). The pushes: a new order · a customer's cancel · a refused capture, which also marks the order *payment refused, don't hand over* · a disabled payment account, which also shows a banner. A push needs the vendor app installed on the Home Screen |

The email provider is under *Infrastructure*.

## Payment

- Stripe Connect: **Accounts v2, direct charges, the Express Dashboard**, Stripe collecting its fees from the vendor and covering losses (*Connect setup*, below). Vendor = merchant of record; Stripe does KYC, payouts, disputes. Market Miam never holds funds → no DSP2 licence.
- Hosted Stripe Checkout, `capture_method: 'manual'`. 3DS, Apple/Google Pay, PCI SAQ A.
- Refunds only to the card, from the Express Dashboard, recorded from webhooks; disputes are their own events (*Flow*, *6*).
- **Order cap 119,99 €.** ≥120 € online contracts must be archived 10 years (L213-1, D213-1), breaking one-day retention. The server applies it when it prices an order (*Calls with no login*).

### Connect setup

Read in Stripe's docs on 2026-10-29, tried in the sandbox on 2026-11-15. Standard, Express and Custom accounts
are legacy; a new platform creating v1 accounts gets an error unless it turns v1 support on.

| Setting | Effect |
|---|---|
| Accounts v2, merchant | Stripe's path for new platforms since December 2025 |
| Direct charges | The vendor is merchant of record. Stripe's August 2026 block on direct charges covers legacy Express and Custom accounts only |
| Stripe collects fees | The vendor pays every Stripe fee on their payments: 1.5% + 0.25 € per standard EEA card, 2.8% + 0.25 € premium, 20 € per dispute received and 20 € more when answered. Market Miam pays no Connect fees. Every figure, and what is not settled, a released hold's fee above all: `docs/STRIPE-FEES.md` (read 2026-12-29) |
| Stripe covers losses | Market Miam carries no loss. We can't pause a vendor's payments or payouts, or debit them |
| Express Dashboard | Decided 2026-10-30. Our branding and a simpler screen than Stripe's full Dashboard. With Stripe covering losses it reached general release in `2026-11-18.endive` (Stripe support's automated reply, 2026-12-28; the sandbox creates such an account on that version, tried the same day); account creation, and only that call, sends that version. Vendors reach it through a single-use login link from our app, then a code Stripe texts or emails them. We set Radar rules from our dashboard, and both of us see what Radar blocked |
| Payouts | First payout 7 to 14 days after the first payment, then 3 business days after each capture. Tell vendors before their first market with ordering |

- Fees and losses are set when the account is created and can't change. A vendor's existing Stripe account can't
  be linked: OAuth needs Accounts v1, and Stripe advises new platforms against it. Read
  [Accounts v2](https://docs.stripe.com/connect/accounts-v2),
  [Account configuration](https://docs.stripe.com/connect/accounts-v2/connected-account-configuration),
  [Risk and liability](https://docs.stripe.com/connect/risk-management),
  [Fee behaviour](https://docs.stripe.com/connect/direct-charges-fee-payer-behavior),
  [Pricing](https://stripe.com/fr/pricing), [Connect pricing](https://stripe.com/fr/connect/pricing),
  [Payouts](https://docs.stripe.com/payouts).
- **Sandbox, 2026-11-15**, from our French platform's sandbox, each account created from an account token.
  The general release, `2026-10-28.endive`, refuses Express with Stripe collecting fees and covering losses, with
  `account_controller_unsupported_configuration`, which Stripe's reference ties to the preview being off;
  `2026-10-28.preview` accepts it. The general release reads the account back and makes its onboarding link, so
  only the create call needs the preview. The full Dashboard with Stripe collecting fees and covering losses is
  accepted on the general release. An account's dashboard can't change once set, so every account keeps the setup
  it was created with.
- **We build on Express** (decided 2026-11-15). The setup left its preview for general release in
  `2026-11-18.endive`, so nothing suggests accounts already on Express change, and the live client's account starts on
  Express (2026-12-28). Read
  [Release phases](https://docs.stripe.com/release-phases).

## Engineering

### Domain / API

*Newer in ADRs 0066 to 0069* for the context, the payment account and the webhooks; the code now carries the build.

- New context `packages/ordering` on shared event log (ADRs 0048, 0066), asking Market Days through narrow published queries, with the vendor's erasure the one event it consumes. Orders attach only to live days, whose stream exists (menu set) → no MarketDay materialisation (LIVE-MODE decision 50 trigger not fired).
- Payment port + in-memory fake; Stripe adapter over raw HTTP, its contract run against an HTTP fake on every push and the sandbox nightly (ADR 0069). Local webhooks via Stripe CLI.
- Payment account: its events, the webhook notices and the processor that reads them (*Flow*, *Step 1: the payment account*; ADR 0068): one per vendor, registered after publication, retired on erasure.
- Webhooks: verify signatures (`rawBody: true`); at-least-once → a stream keyed on the identity Stripe sends back, its first event the gate (ADR 0067). Account notices go through one processor, since their state goes both ways; payment events go direct to the day's order book, where each order only moves forward.
- Order confirmed from webhook only, never from redirect.
- Per-day key, e.g. `${vendorId}:orders:${marketId}:${date}`, in Ordering's own key store (see Keys below).

| Encrypted under day key | In clear |
|---|---|
| Email (from Checkout; no phone) and the first name the customer may type in the basket | Order number, dishes, amounts, times, status, Stripe IDs |
| Collection code | |

- Code: checked server-side; never in vendor read model or API; unique across the day's book, paid or collected; a code matching no paid order recorded, never capped, the api answering at most 20 attempts a minute per vendor (2026-12-13).
- Only the email processor decrypts the email → no plaintext projection to clean.
- Cash-register closings (daily per market day, monthly, annual) + publisher attestation, for VAT-registered vendors (see Legal → Cash register).
- Sweeps in the API, registered with its `Sweeps`: the day's keys shredded hourly (built); unanswered orders expired each minute, through a view of orders awaiting an answer (2026-12-13, built); paid orders not collected ended each minute, 30 seconds after the expiries, through a view of uncollected orders (2026-12-16, built). An order or a vendor's day that fails is skipped and tried again at the next pass, and a sweep failing five tries in a row turns the health check to 503 (ADR 0083).
- Shred at midnight, Paris time, on the market's date, **not at close** or `endTime`: close is by hand (ADR 0049), vendor can reopen until `endTime` (decision 50), and the end-of-market emails need the key (*Flow*, *5, the day's key*, 2026-11-22).

### Calls with no login

All five land on `apps/api`, next to the public storefront route.

- **Place an order**, from the customer's browser:
  - The browser sends dish IDs and quantities to the storefront's own address, named by its subdomain, so vendor
    IDs never reach it (2026-11-27). A refusal answers with a reason the storefront can tell the customer, apart
    from a malformed request and a storefront that isn't there (2026-11-27). The server prices them from the day's
    menu and applies the 119,99 € cap.
  - The day must be live and open, the dishes on its menu and not sold out, the vendor able to take payments.
  - The customer accepts the vendor's CGV with a box before ordering, and a request without the acceptance is
    refused; the acceptance comes back with the completed page into the order, so nothing is recorded before Stripe
    holds the card (2026-11-28). It names the CGV by the SHA-256 of their text, so each order says which text it was
    taken under with no version number to keep, provided every text shown can be produced again; checked against
    the vendor's current text once their CGV page exists (2026-11-29). The CGV are a model every vendor adopts,
    drafted on the safest reading and approved 2026-12-04 (`CGV-CLIENTS.md`), until the lawyer answers A1.
  - Rate limit per IP, the visitor named by Cloudflare's `CF-Connecting-IP` (2026-11-28): Render keeps whatever
    `X-Forwarded-For` the client sends, leftmost, while Cloudflare refuses a request that carries its own
    `CF-Connecting-IP`. In place before Ordering reaches production, since a checkout costs a Stripe call on the
    vendor's account once it takes payments.
- **Whether the vendor publishing a storefront can take payments**, from the customer's browser only (2026-11-29:
  nothing the server renders shows the answer, and a render waiting on Ordering would hold the menu back). Nothing
  beyond being a read: asked once per page view on a live day, never polled, beside Market Days' answer, which never
  carries Ordering's (ADR 0066); the storefront offers ordering on a live day of a vendor who can. An error hides
  ordering, never the menu (2026-11-28).
- **Order status**, from the customer's browser: the link names the order by its market, date and ID, a random UUID,
  never its number, the vendor from the storefront's subdomain (2026-12-16). It answers the order's state in the
  book's own words and, once paid, its code, only while the code can collect the order and never after midnight,
  Paris time, on the market's date; the receipt goes by email only. An order the book hasn't placed yet is unknown,
  the storefront asking again. Rejected: a token of its own on the order; the receipt on the page.
- **Cancel an order**, from the customer's browser: the status link, only while the order waits for the vendor. The
  one anonymous write (R1).
- **Their own rate limit**: the status and the cancel count together, per IP, apart from *Check out*'s, which polling
  would eat at a market where customers share an IP (2026-12-16).
- **Webhooks**, from Stripe: Stripe's signature, checked by us; a replay finds its stream's first position taken
  (ADR 0067). Stripe files account events and direct-charge events under different scopes, so accounts and payments
  arrive on separate event destinations, each with its own signing secret.

No captcha of our own until the first real abuse: Checkout already has one, and ours would add a third party and a
privacy-policy line. A double tap needs nothing: the second Checkout page expires unfinished.

No rate limit per IP anywhere else (2026-11-28). The storefront's first render is fetched by its own server, so
every visitor would share one address; Stripe sends every vendor's events from a few addresses, and its signature
already refuses a forged one; the health check costs nothing.

### Keys

`getOrCreateKeyFor` silently minted a new key after a `DELETE`-based shred, so a late PII write resurrected erased data. Two cases, two fixes:

| Key | Death date | Fix |
|---|---|---|
| Vendor (`${vendorId}`, `:legal`) | Arbitrary (erasure; legal key +5 years) | **Tombstone**: `shred` nulls the key material, keeps the row with `shredded_at`; `getOrCreateKeyFor` throws on it; `findKeysFor` leaves it out → `SHREDDED`. Also a dated proof of erasure (RGPD art. 5(2)). **Shipped** with mentions légales slice 3, with `shred_after` + a daily `shredDue` sweep (ADR 0056 amendment) |
| Market day (Ordering) | Known at mint: midnight, Paris time, at the end of the market's date (*Flow*, *5, the day's key*) | **Deleted by date, no tombstone**: each key holds its market's date; minting a key for a day before today throws; an hourly sweep deletes the keys of every day before today, so they go within an hour of midnight and a late or missed run erases nothing early, and records the erasure once a night for read models to clear their copies (2026-12-08). *Place order* refusing a payment after the day ended blocks first; the mint rule turns a failure of it into a loud error, not silent retention. A market ending after midnight would keep its key until the midnight after it ends: held until Market Days accepts one (2026-12-07) |

- Day keys live in **their own table** (e.g. `order_data_keys`): different lifecycle (bulk churn, ~78k rows/yr at 500 vendors) and different context (ADR 0048).
- Wiring: **stack a second `ShreddingEventStore`** for Ordering's event types (disjoint from Market Days'), with its own registry of personal-data fields and its own key store over that table. Market Days keeps its vendor keys and their scopes.
- `DELETE` ≠ instant erasure: old row versions persist until VACUUM; PITR backups hold keys until the window rolls off. Policy B: "deleted at end of market day, gone from backups within N days".

### Live updates

Polling on both sides, web push for the vendor. No WebSockets: every client action (confirm, refuse, code) is a plain HTTP command.

| Page | Mechanism |
|---|---|
| Vendor, foreground | Poll every 15 s, lengthened from 5 to cut the api's requests by two thirds (2026-12-23). A sound on each new order to answer, on any screen of the app, and again 30 seconds after the last while one awaits, a held answer counting as answered and one taken back or unsent as new; never for a customer's cancel. Armed by the first touch, which plays a sound owed since; muted by a switch on the live screen, remembered on the device. The screen kept awake while the live screen shows, the stall takes orders and the sound is on; where the phone can't, the screen says to keep it on (2026-12-21) |
| Vendor, background / screen off | Web push on new order. Timers throttle and connections drop there, SSE included. iOS: installed PWA only, 16.4+ |
| Customer, order pending | Poll every 30 s, stop once paid or ended. Email is the fallback |
| Customer, storefront | Refresh every 60 s while its market is live. The api caches a published storefront's answer, whole, for 30 seconds in its memory, its dozen queries paid once per stall and no longer once per viewer: a sold-out dish shows at worst 90 seconds late, *Check out* refusing what the page still shows. "Coming soon" and unknown subdomains are not cached, so a vendor who publishes sees it at once; one unpublished or erased is served up to 30 seconds more. Reads arriving together share one computation, and each read's span says `cache.hit`. Development and the test apps cache nothing (2026-12-23) |

Vendor latency is dominated by the vendor glancing at the screen, not by the poll interval.

On a screen 1024 px wide or more the vendor's keypad and confirmations are centred dialogs, and every screen but the
live one is capped at 640 px. In landscape from 1024 px wide, while the stall trades, the live screen is a counter
board (2026-12-23): accepted orders as tickets, oldest first, with a tally of what is left to prepare; a new request
takes the screen as a card, its buttons inert for a third of a second, and gives way to the keypad; "Prête" folds a
ticket away, told to no one; an order that falls through stays in red until seen. Three columns of the phone's cards
were tried first and taken off as too busy (2026-12-22). Narrower or upright, the screen lists the same tickets
(2026-12-24): *Demandes*, where a request keeps its place in the list, *À préparer*, *Prêtes* and *Remises*. What is
ready is remembered by the app alone, until it is reloaded, and no other device sees it.

The vendor's keypad says what a code did (2026-12-22). While the code is checked its digits stay, the keys are disabled
and a status says so. A right code replaces the keys with a green confirmation: the order's number, the first name
when given, its lines, and one button, the hand-over being already recorded; an order already handed over shows in
amber, to check with the customer; one refunded, disputed or refunded at closing in red, not to hand over, with
why. Every close empties the keypad, and an earlier answer never shows for a code typed again. A code matching no
order, too many tries and a code not sent stay on the keypad, its digits cleared, to retry (2026-12-24). Two tones, silent with the order sound: a
fast rising triad for a right code, a fast falling tritone for any other answer.

- "Something changed" is an observable port in the frontend; the adapter is a timer now. SSE later = adapter swap, refetch code unchanged, except that the re-read then keeps the latest request waiting while one runs: today's `exhaustMap` drops a request made mid-read, which a timer's next tick makes good and a poke would not (2026-12-06).
- Polls answer `304` when nothing changed: per vendor-day latest position held in memory, fed by each instance's LISTEN/NOTIFY (ADR 0030). No DB hit on most polls. Deferred until poll volume or database load shows in Honeycomb: a poll costs one indexed read until then (2026-12-05).

**At 500 vendors** (Saturday-noon estimate: ~400 live vendors at 15 s ≈ 27 req/s; ~2.2 orders/s × 3 min pending ≈ 400 customers at 30 s ≈ 13 req/s; ~40 req/s total, cheap reads; the storefront's refresh not counted: each viewer every 60 s, its dozen queries cached, at most twice a minute per stall):

| Pressure | Mitigation |
|---|---|
| Honeycomb volume: ~17M spans/day from polls vs a free tier of ~20M events/month (check plan) | The three polls sampled once answered: every red and every poll over 500 ms whole, the healthy rest 1 in 20 for the vendor's, 1 in 10 for the customer's (ADR 0026). Don't trace `304`s. First thing to hurt |
| Serialized appends (ADR 0028): ~10 appends/s of order events under one global lock | Measured ceiling ~165/s at a 1.7 ms round trip (M6 baseline). Keep slow work out of processor transactions that append |
| Projection lag: one subscription catches up across all vendors | Measure in Honeycomb; stale list = lag |
| Subscriptions: a recorded event wakes only the subscriptions that handle its type, the others catching up once a minute; sixty orders measured at 153 statements an order, where every event waking all 24 cost 614 (ADR 0030, amended 2026-12-24) | `npm run measure:subscriptions` after a change to them; next, a subscription loading only its own types (`NEXT_BEHAVIOURS.md`, *Deferred*) |
| Email: ~3 per order, ~8 000 orders/h peak | Provider tier |
| Manual ops: refund queries, Stripe onboarding, DAC7, cash-register attestations | Not technical; plan for it |

SSE trigger: Honeycomb volume or Render bill. Then poke-only + HTTP refetch, mirroring ADR 0030. `EventSource` can't send `Authorization` (Auth0 bearer) → fetch-based SSE client or cookie, not a token in the URL (leaks to logs). Heartbeat ~30 s.

### Vendor app

Phone-first, as today: many vendors have no tablet, and the phone lives in a pocket at the stall, so pushes are the main channel. Decided 2026-10-31:

- Market-day screen: the orders, with a "⋯" menu in the header for what is needed less often: the sold-out dishes, the menu's editor, closing the stall (2026-12-24, in place of two tabs). The sound keeps its own row. The dishes fill the screen, one tap per dish to mark it sold out, with a button back to the orders. Back to the orders whenever the app returns to the foreground; a new order raises a count on that button and a push, and never leaves the dishes on its own, so nothing moves under the vendor's thumb. No log-out on this screen, phone or tablet: it is not needed there, and dangerous mid-service.
- Onboarding: today's setup checklist in two phases. Phase 1 unchanged up to publication. Phase 2, *Préparer la prise de commande*, a card above the published home's market days: the VAT rates for a vendor who charges VAT (built), connect Stripe, install the app, allow notifications, wait for Stripe's checks, then ordering opens. No steering from one step to the next, so nobody is pushed towards photos they don't have yet. Vendors already published, the live client among them, see only phase 2.
- Installable app (manifest + service worker): pushes on an iPhone need it, iOS 16.4+; Chrome on Android doesn't.
- Stripe onboarding after publication: the storefront goes live with its legal identity and terms, so Stripe's website check has a site to read, and ordering opens once the account can take payments (R4). The live client connects Stripe the same way. The prefill leaves the vendor's browser as a Stripe account token (R3).
- Live order list: number, dishes, state; confirm / refuse.
- Code input; *remis sans code* per order.
- *Open my Stripe*: an Express Dashboard login link, made on each tap (*Connect setup*).
- Pushes (see Live updates, and *Vendor pushes* under *Flow*). Email backup for new orders.
- Pause ordering during a rush: for a set time, with a default, or until resumed.

Wireframes, lo-fi, second draft agreed 2026-12-05: [`design/vendor-app-wireframes.html`](design/vendor-app-wireframes.html) (font inlined), rendered as `design/vendor-app-wireframes-01-attente.png` to `-19-pret.png`, with `-12b-sans-commandes.png`, grouped by the backlog's ordering items. The page lists what they decide, each choice recorded in the backlog item it shapes, and what is not drawn.

Mock-ups, agreed 2026-12-05: every frame of the wireframes and the VAT step's screen (its rates waiting on K7; redrawn 2026-12-09 as a default rate and groups, frames 14 bis to 14 quinquies), drawn on the design system, in the Design canvas [Miam · Commandes](https://claude.ai/artifact/SU6FzpABFXUKQVdCqEu9Bo). The design system is the Design System artifact [Miam](https://claude.ai/artifact/KgsfLTnA1UgK7RtzNJYMNc), generated from `packages/design-system`, which stays the source; the components the mock-ups proposed are in `theme.css`, shown on the design showcase.

### Storefront (`customer-frontend`)

- Basket, Checkout redirect, order-status page behind unguessable link (live updates, shows code). The status page,
  built 2026-12-19 from its lo-fi wireframes ([`design/storefront-status-wireframes.html`](design/storefront-status-wireframes.html),
  agreed 2026-12-18): nine frames by what happened to the order and the customer's money, a cancelled order's reason
  by what the customer can do next, the code in three pairs with the order's lines and total; the page asks again every
  30 seconds while the order can change on its own and when it comes back into view, gives a 404 up after 2 minutes, and
  keeps what it shows through a failed request. The emails, when they come, link to it rather than replace it. The
  customer's cancel, built 2026-12-19, only while the order awaits the vendor's answer: two taps in place, no
  optimistic update since a cancel racing the acceptance is refused as a matter of course; too late, the order asked
  again and the customer alerted; not sent, the customer alerted and the order left as it was. A paused basket, built 2026-12-19:
  the storefront's answer carries the live day's pause as it holds when asked, and the basket disables *Commander*
  with a note saying until when, back at the storefront's next refresh. Sold-out variants, built 2026-12-19: Market
  Days lists a dish with every variant sold out among the sold-out dishes; the sheet keeps a sold-out variant in
  place, disabled, with its *Épuisé* pill, and says so where a chosen one sold out at the refresh; *dès X* reads the
  lowest price still on sale; the basket flags the variant's line as a sold-out dish's.
  The dish sheet, redesigned 2026-12-22: its action (the quantity and *Ajouter*, *Dans votre panier*, the sold-out
  line, or a prompt to choose a format, none being preselected) is pinned to its foot, in view without scrolling; the
  photo is a cropped banner, nothing standing in for a missing one; a description over 140 characters folds behind
  *Lire la suite*; the sheet is as tall as its content, up to 90% of the screen, with a close button.
  The home, redesigned 2026-12-22: a short cover, then one status block saying what a customer can do now (orders
  open until the day's end, paused, at the market without online orders, opening today, the next market's date, a
  cancelled market, none planned), its first line short by its wording and its type scaling with its block; the
  server says when the next market opens today, the phone's clock never consulted. The next market's dishes are
  rows that open the sheet, with a count for a dish in the basket and nothing where a photo is missing; later markets
  are rows opening on their planned dishes; the carte takes the same rows. While the stall takes orders, a dish on sale
  shows a "+" where its count would be (2026-12-24), nothing on the home having said that dishes can be ordered; it opens
  the sheet as the rest of the row does. No quick add from a row: the sheet is where a customer sees a dish's allergens
  before choosing it.
  The order's follow-up, redesigned 2026-12-22: three steps (sent, the stall's answer, to collect) while the order
  moves forward, none once it broke off; while the stall answers, the minutes left and the deadline, both the
  server's at each poll, the phone's clock never consulted, the server answering `expired` from the deadline on;
  the cancel a link under the order's lines; the code with the market's place and closing time, read from the
  storefront's day; every ending in one block with a good, neutral or sorry mark, what happened to the money set
  apart.
  The basket, a sheet since 2026-12-22: `/panier` shows the home with the basket over it, a centred dialog on
  desktop, closing onto the home; an empty basket has no sheet, the address then leading home, as taking the last
  dish out does. The order button is pinned with the total, the pause's note with it; an unticked CGV box takes
  the focus. The first name is held with the basket and shown again on reopening, the CGV box never kept ticked:
  accepting is done just before paying. The home holds the one link to the basket, a bar on phones, docked beside
  the menu on desktop.
  "Demande", since 2026-12-23: after the button, an order is called a "demande" until the stall accepts it, on the
  customer's follow-up page, in the emails and on the vendor's side; the button, the CGV line and the withdrawal
  notice keep the law's "commande". The basket says the four steps above its button (the button leads to the payment
  page; validating the payment commits to pay if the stall accepts, the card held; the stall answers within 10
  minutes; accepted, the card is charged and the code sent), and a page at `/comment-ca-marche` says them at length
  with the refusal, the change of mind and the no-show. The CGV's article 5 names the word in one sentence.
  Wireframes of the basket, lo-fi, their third draft agreed for slice 1 on 2026-11-29: [`design/storefront-basket-wireframes.html`](design/storefront-basket-wireframes.html) (font inlined), rendered as `design/storefront-basket-wireframes-01-vitrine.png` to `-13-vide.png`, with `-02b-fiche-panier.png` and `-03b-fiche-variantes-panier.png` added on 2026-12-04. Decided: a dish is added only from its sheet; on 2026-11-29, slice 1's choices: no message on adding, a floating basket button with the number of dishes and the total, nothing new before the market opens, and the basket as a page of its own, led back from by the storefront's own header, empty when opened directly; and copy that agrees with no dish's name. The page lists the choices still open, each decided with its behaviour; the copy before *Commander* waits on the lawyer's A1.
- Allergens per dish (INCO 1169/2011 art. 14).
- Per-vendor CGV page; prices TTC.

### Infrastructure

- Stripe platform account: open.
- Transactional email: **Brevo** (French, EU-hosted; free tier 300 emails/day, about 75 orders), decided 2026-10-31, with its DPA and log retention we set. Set up the same day: a retention rule keeps transactional logs and email previews 30 days (otherwise forever), and it already sends the vendor login emails as Auth0's email provider, which come out of the same 300 a day. Its logs keep recipients' addresses past the shred, so policy B names it (C1); policy A names it for the login emails (C4). Emails carry only the status link, the code where needed and a status line, never the customer's name.
- Render Postgres backups + PITR: losing the DB = money taken with no order.
- Payment-failure alert — both Honeycomb triggers already used.
- Mobile signal at clients' markets: confirm and code check need network.

### Website

Holding page live (`9e054a0`, `WEBSITE-PLAN.md`). Rebuild around ordering once shipped. Pricing promise dropped: live client co-designed pricing, has a year free.

## Legal (lawyer + accountant)

*Newer in the briefs*, in French, published from `ordering-board/` as the `ordering-board` static site: the lawyer's (`avocat.html`), the accountant's (`expert-comptable.html`), and the draft vendor terms (`conditions-traiteurs.html`), annexe 6 of the lawyer's. The plan cites their questions by number (A1, B3, C1–C4, E1, K6 …).

Prerequisite: `MENTIONS-LEGALES-PLAN.md` slices 3–9 (vendor identity + médiateur on page).

| Area | Point |
|---|---|
| Consumer (vendor = seller) | Distance contract (L221-1). CGV template from Market Miam, drafted in `CGV-CLIENTS.md`: charge captured on confirmation; no withdrawal for perishables (L221-28 4°); confirmation email = durable medium (L221-13) |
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

Each is tagged *Decide*, ours; *Check*, in Stripe's docs, at the source, before building on it; or *Lawyer*, in
the brief.

- **Q5** (*Check*; step 3a, R2). When a capture is refused for good, which webhook reports it, if any? An expired
  hold sends `charge.expired` and `payment_intent.canceled`. No page names an event for a capture call Stripe
  refuses: the call returns an error. The sandbox can't make one: Stripe's test cards fail a refund and open
  disputes, but none fails a capture. So two sandbox checks, run on the platform's own account, since a vendor's
  can't take a hold before onboarding. Capturing a cancelled hold returns an error, `payment_intent_unexpected_state`,
  and sends no event; cancelling the hold sent `payment_intent.canceled` alone (2026-11-15). A hold left 7 days sends
  both expiry events, read 2026-11-22: each of the two placed on 2026-11-15 sent `charge.expired`, then
  `payment_intent.canceled` with `cancellation_reason` `expired`, at its `capture_before` to the second, and nothing
  before. The expired charge still reads `succeeded`, uncaptured, so a charge's status never means paid. Stripe
  support's automated reply (2026-12-28), from the docs alone: no page describes a plain capture, within the
  authorised amount, refused on a hold that is still valid; a capture asking for more is a new authorisation the
  issuer can decline with `card_declined`; either way the call's error is the only signal, with no event, and
  `charge.captured` is sent for a capture that succeeds only. A person at Stripe support (2026-12-28): a valid hold
  can still be refused at capture, in exceptional cases, the issuer or the network reversing or refusing it; the call
  usually answers `card_declined`, sometimes with the issuer's `decline_code`; no event comes before the try and none
  is for a failed capture; `payment_intent.payment_failed` may follow if the payment moves to a failed state, and
  nothing if it stays `requires_capture`. So the call's error is the signal, and the processor recording the refusal
  itself is an exception to R2, built 2027-01-01 (*R2 on capture*); `payment_intent.payment_failed` is not
  subscribed, to look for after the first real refusal. No Stripe page read says which codes a capture answers, nor
  what becomes of the hold after a declined capture, and the sandbox cannot decline one. A connected account on the full Dashboard can edit a payment's
  metadata by API with its own key, the payment being its own object; whether the Dashboard's screen offers it is not
  documented (same reply; *Flow*, *2, identity*). Read
  [Place a hold](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method),
  [Event types](https://docs.stripe.com/api/events/types), [Testing](https://docs.stripe.com/testing).
- **Q7** (*Decide*; step 4). Code attempts before a lockout, and how long the lockout lasts.
- **Q10** (*Lawyer*; step 1, brief B3). DAC7: is Market Miam a platform when each storefront is one vendor's own
  shop? If yes, an EI's date of birth and tax number are owed, and asking for them before the Stripe account is
  created lets R3 prefill them.

## Order of work

Where each step stands is `NEXT_BEHAVIOURS.md`'s *Where we stand*.

1. Lawyer + accountant: cash register (confirm scope + self-attestation route), DAC7, CGV + no-show clause, CGU, P2B, policy B, and a full read of every text already online, none of them reviewed yet (brief E1).
2. Stripe platform account (open); test onboarding with live client.
3. Finish mentions légales and add allergens: both deployed 2026-10-13. Each rollout still waits on the live client (`MENTIONS-LEGALES-PLAN.md` slice 8, `ALLERGENS-PLAN.md` slice 4).
4. Key tombstones for vendor keys: done with mentions légales slice 3 (`21a993e`).
5. Ordering context: payment port, webhooks, idempotency gate (designed for step 1 in ADRs 0066–0069), day-key store + expiry, code check, scheduler.
6. Vendor app: onboarding, live order list, code input, *remis sans code*.
7. Storefront: basket, Checkout, status page; email provider.
8. Website rebuilt around ordering.
9. Check signal at markets; pilot with real cards, small amounts.
