# 0069. The Stripe adapter: raw HTTP, one contract, the sandbox nightly

Date: 2026-11-15 · Status: Accepted

Builds on ADRs 0006, 0012, 0060 and 0068.

## Context

The Auth0 adapter set the pattern: one contract, run against an in-memory fake, against the
adapter on an HTTP fake on every push, and against a test tenant by hand, which refuses the
production tenant. The in-memory fake also serves the api's specs and the api run locally with no
Auth0.

Stripe differs:

- **Its preview moves.** The version our setup needs will be replaced, and the setup can change
  with it (Q14). A run by hand would catch that once someone thought to run it, likely after a
  vendor's registration had failed.
- **CI on every push decides deploys**: main deploys once its checks pass.
- **The sandbox can't make the cases that matter most.** It won't time out or answer 5xx on demand,
  which ADR 0068's retry rule rests on.
- **Preview features need Stripe's beta SDKs**, by Stripe's own docs.

## Decision

**Raw HTTP, no Stripe SDK.** Stripe's version is set per call, our own types cover the few fields
we read, and webhook signatures are checked by Stripe's documented scheme.

**One contract for the Stripe port, run three ways:**

1. **An in-memory fake** that speaks the port only, never Stripe's statuses, for Ordering's specs,
   the api's specs and the api run locally with no Stripe key.
2. **The adapter against an HTTP fake**, on every push. It plays the timeouts and 5xx the sandbox
   can't.
3. **The adapter against the sandbox**, nightly and by hand. It refuses a live key, as the tenant
   spec refuses production, and closes every account it creates.

**Each fake has its own job.** The in-memory fake lets a spec prove the retry rule; the HTTP fake
proves the adapter turns timeouts into ambiguous answers and Stripe's 4xx into refusals, and that a
token error is a refusal only when no account was created for the registration (ADR 0068).

**The nightly run's key is a sandbox secret key** (amended 2026-12-15: not a restricted one, as written
at first; it sets an event destination's events, ADR 0076), kept as a GitHub secret and used for nothing
else.

**Webhook delivery stays out of CI.** Signatures are checked against vectors the specs build from
the documented scheme; delivery end to end is Stripe's CLI, run locally.

## Consequences

- A red night says the preview or Stripe's answers moved, within a day, and blocks no deploy.
- Stripe's wire format lives in the adapter and its HTTP fake; every other spec speaks the port.
- The signature check is ours to get right, with its spec as the guard.
- The owner creates the sandbox key before the first nightly run.

## Rejected

| Option | Why not |
|---|---|
| Only the adapter against an HTTP fake, no in-memory fake | Stripe's JSON would reach every Ordering spec, and a field changed by the preview would break dozens of them |
| The sandbox on every push | A sandbox hiccup would hold back production |
| The sandbox by hand only, like Auth0's tenant | The preview moves without telling us |
| Stripe's beta SDK | A beta package in production, for one call |
| The stable SDK, the preview's fields passed untyped | Two ways of calling Stripe, and the one that matters most is the untyped one |
| `stripe-mock` | Stateless: it can't keep an account between calls, or time out on demand |
| Receiving the sandbox's webhooks in CI | A public endpoint or a running CLI in CI, to test what the signature vectors already prove |

## Amendment (2026-12-11): the Payments contract, and what a refusal means

- **The `Payments` contract runs on a sandbox account onboarded by hand and kept open**
  (`STRIPE_SANDBOX_PAYMENTS_ACCOUNT`, a repository variable), since a page can only hold a card on an account
  whose onboarding is done, and onboarding needs a person to accept Stripe's terms. The run releases every hold it
  leaves on the account.
- **A page is paid without a browser through `POST /v1/payment_pages/{id}/confirm`**, with a `tok_visa` payment
  method carrying a name and an email, as Stripe's CLI completes one. The endpoint is undocumented: if it moves, the
  night goes red and no deploy waits on it. The customer double never throws on a refused payment; reading the page
  back is what checks that the card was held.
- **Each adapter has its own client, built with its port's unreachable error** (`PaymentAccountsUnreachableError`,
  `PaymentsUnreachableError`), so no port's error leaks into another's.
- **Any refusal from Stripe when making or reading a page is a bug of Market Miam's**, thrown loudly: Stripe makes a
  page even on an account that can't take payments, and a held page always carries an email, since Stripe won't
  complete one without it. A held page naming no order, a page Stripe has no record of, and a refused page each
  throw an error of their own, answered 500. So do a refused onboarding or dashboard link, and a refund or dispute
  Stripe has no record of on the account (2026-12-15).
- **Rejected:** the contract's held-page rows run against `InMemoryPayments` and `FakeStripe` only, since the shape
  of the held page is what moves most under the adapter; a page paid by hand once and kept as a fixture, which would
  check a page from one moment.

## Amendment (2026-12-13): what the sandbox showed

Facts about Stripe that shaped the adapters and `FakeStripe`, checked in the sandbox on the dates given.

- **Accounts (v2).** A call naming no version is refused, 400. An account token sets no country, so the
  creation sends `identity.country: fr`. An account not the platform's, or a closed one, reads 403 `forbidden`,
  never 404, so `read` throws. Closing an account names its `applied_configurations`; listed accounts leave out
  closed ones (2026-12-09/10). An onboarded account owing nothing answers `requirements: { summary: null,
  entries: [], alternatives: [] }`; each entry says whom it awaits, `user` or `stripe`; a v2 account has no
  `details_submitted`. A form left halfway keeps entries awaiting the user and raises `[requirements].updated`;
  once submitted, the requirements went and card payments turned `active` within a second, in the sandbox
  (2026-12-12). The platform can't accept Stripe's terms for an account whose requirements Stripe collects
  (`tos_acceptance_on_behalf_not_allowed`), and a French platform changes an account's identity only through a
  token (`account_token_required`), so the contract reads an account onboarded by hand (2026-12-12). The
  business URL, product description and activity code (`configuration.merchant.mcc`, 5811) go with the
  creation, not the token, and answer their requirements; the support phone stays Stripe's to ask (2026-12-13).
- **Account tokens (v2).** `POST /v2/core/account_tokens` answers a browser from any origin and a publishable
  key alone, and a token lives an hour; Stripe.js makes only v1 tokens, which a v2 account refuses
  (`v1_token_invalid_in_v2`). A company's carries `registered_name`, an address in parts (`line1`,
  `postal_code`, `city`, `country`, `fr` or `FR`), a phone in international form and `id_numbers` (`fr_siren`,
  `fr_vat`; there is no `fr_siret`); France refuses the structure `private_company`; the legal representative
  can't go in one. An individual's takes `given_name`, `surname`, email, phone and address. With the address in
  the token, Stripe stops asking for it (2026-12-12/13).
- **Links.** An onboarding link is a v2 account link (`use_case.type: account_onboarding`), its refresh address
  required, `configurations` refused, `http://localhost` accepted; it lives 5 minutes, and an account may have
  several. A v1 login link works on a v2 Express account only once onboarding is complete, refused 400 before
  (2026-12-12).
- **Checkout.** Each line's metadata reads back through `expand[]=line_items`, and an inline price leaves an
  inactive Product per line (2026-11-22). A page completed with a held card reads `complete` and `unpaid`, its
  PaymentIntent `requires_capture`; on a connected account it completes through the confirm endpoint with
  `Stripe-Account`, needing a billing name (`billing_details_name_blank`), and reads back with `Stripe-Context`
  (2026-11-25, 2026-12-10). A page's `payment_intent_data[metadata]` lands on its PaymentIntent, apart from the
  page's own, and stays there through capture (2026-12-13).
- **Abandoned pages.** A page has no PaymentIntent until the customer tries to pay: one abandoned before any
  attempt sends only `checkout.session.expired`. One abandoned after a declined card sends
  `payment_intent.payment_failed`, then, when the page expires, `payment_intent.canceled` with
  `cancellation_reason` `automatic`, its metadata intact: a hold released for an order never placed (2026-12-13).
- **Capture.** Capturing a held PaymentIntent answers `succeeded` at once, and emits `charge.captured` then
  `payment_intent.succeeded`; as thin events, `v1.payment_intent.succeeded` names the PaymentIntent in
  `related_object` and the account in `context` (2026-12-13). A vendor can capture a hold by hand from the Express
  Dashboard; it sends the same two events, their `request.id` empty (2026-12-13). Capturing a hold already
  released, or captured under another key, answers 400 `payment_intent_unexpected_state` (2026-12-15).
- **Release.** Cancelling a held PaymentIntent answers `canceled`, and the same again under the same key; under
  another key, a hold already released or captured answers 400 `payment_intent_unexpected_state`. As a thin event,
  `v1.payment_intent.canceled` names the PaymentIntent in `related_object` and the account in `context`
  (2026-12-15).
- **Refund.** A card refund answers `succeeded` at once, its `amount` and `payment_intent` on it, and the same again
  under the same key; under another key, a payment already refunded answers 400 `charge_already_refunded`, a
  disputed one 400 `charge_disputed`, and a hold not yet captured 400, Stripe asking for the hold to be cancelled
  instead. The failing test card's refund reads `succeeded`, then fails about two minutes later
  (`expired_or_canceled_card`): `v1.refund.updated`, then `v1.refund.failed`. A refund or a dispute Stripe has no
  record of on the account reads 404 `resource_missing`, which only a bug names, so the adapter throws (2026-12-15).
- **Dispute.** A payment held from the dispute card (`tok_createDispute`, here through a checkout page) is disputed
  seconds after capture: `v1.charge.dispute.created`, then `.funds_withdrawn`, status `needs_response`, its `amount`
  and `payment_intent` on it. Evidence submitted, a won dispute sends `updated`, `under_review`, `funds_reinstated`,
  `closed`, `won`, a lost one `updated`, `under_review`, `closed`, `lost`, within seconds; `.won` and `.lost` aren't
  in Stripe's list of event types. Statuses read `won`, `lost`, `warning_closed` for an inquiry closed, and open for
  any other (2026-12-15).
- **Thin events.** A completed page emits `v1.checkout.session.completed`, its `related_object` naming the
  session and its `snapshot_event` the v1 event. An event about a connected account's object names the account
  in `context`; Stripe lists it, and fetches the object, only as that account (`Stripe-Context` or
  `Stripe-Account`), `resource_missing` otherwise. A thin destination from `@accounts` is accepted by the API,
  though the Dashboard's picker doesn't offer it (2026-11-24, 2026-12-11). A refund's and a dispute's events name
  the refund (`re_…`) or the dispute (`du_…`) in `related_object`, never the payment, `data` null; an event's
  `created` is an instant to the millisecond, as `2026-12-15T17:25:37.041Z` (2026-12-15).

## Amendment (2026-12-16): the notices contracts

- **What Stripe notifies is a contract too.** The api's scenarios drive `FakeStripe`, which raises the notices
  Stripe would; two contracts run against it and nightly against the sandbox hold it to them: a paid checkout, a
  captured hold, a released hold and an issued refund each raise their v1 thin event on the connected account
  (`stripePaymentNoticesContract`), and an account made for a registration raises `v2.core.account.created` on the
  platform (`stripeAccountNoticesContract`). Each reads Stripe's v2 events list by the object
  (`GET v2/core/events?object_id=…`, the account in `Stripe-Context`), which lists v1 thin events with no event
  destination asking for them, and checks the type, the account and the object the webhook reads. `FakeStripe`
  serves the same list.
- **Beside the Payments contract, not in it**: the in-memory payments fake runs that contract and raises no notices.
- **Not checked, as the sandbox can't make them happen on demand**: a hold expiring after seven days, onboarding
  finished and information asked for, which take an account onboarded by hand, and an account token expiring after
  its hour. Rejected: a scenario against the sandbox, whose clock can't move, whose webhooks need a public address
  and whose accounts can't be onboarded by the API.

## Amendment (2026-12-27): a refused capture, release or refund fails

A capture, a release or a refund Stripe refuses throws the port's `CaptureRefusedError`, `ReleaseRefusedError` or
`RefundRefusedError`, with Stripe's code, where it ended the attempt on a trace; its processor's event is then set
aside (ADR 0082). The contract refuses the capture of a released hold and the release of a taken payment, on the
in-memory adapter, the HTTP fake and the sandbox (checked 2026-12-27); a repeat under the same key still answers as
the first did. The `capture refused`, `release refused` and `refund refused` spans are gone.

## Amendment (2027-01-01): a capture answers its outcome

`capture` answers `captured` or `declined`, a capture the bank declines or whose authorization expired (ADR 0082,
amended); any other refusal still throws `CaptureRefusedError`. The sandbox cannot decline a capture, so the HTTP
fake alone carries the case.
