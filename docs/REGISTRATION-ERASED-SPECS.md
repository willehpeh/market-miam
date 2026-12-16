# A registration whose storefront an erasure took away: specs

Temporary: NEXT_BEHAVIOURS.md's Ordering item 6 points here until it lands, then the code and its specs hold what
stays.

`CreatesPaymentAccounts` asks Market Days for the vendor's subdomain to give Stripe a business address. A vendor
erased between `PaymentAccountRegistrationStarted` and the processor reaching it has no published storefront left:
`subdomainOf` throws `StorefrontNotPublishedError`, the processor retries the event forever, and every registration
behind it waits.

## Decisions

Decided 2026-12-16:

1. **The registration is failed**: `PaymentAccountRegistrationFailed`, as for Stripe's refusal. Checked: an erased
   vendor's merchant stream takes the append, the event carrying no personal data to encrypt. Rejected: skipping it,
   the registration left started for good.
2. **The processor sends a prepared request**: `PaymentAccountRequests.prepare(started)` answers a
   `PaymentAccountRequest`, sent with `send()`: a `DeliverableRequest`, creating the account at the storefront's home
   and failing the registration on Stripe's refusal, or an `UndeliverableRequest`, failing it. The kind is chosen once,
   where the request is prepared: in the api by `MarketDaysPaymentAccountRequests` from Market Days' answer, in the
   use case's specs by `InMemoryPaymentAccountRequests`; each kind holds its collaborators, `RegistrationFailures`
   dispatching `FailPaymentAccountRegistration`. `PublishedStorefronts.subdomainOf` goes. Rejected: `subdomainOf`
   answering `Subdomain | 'not-published'` or `Subdomain | null`, the caller choosing by the kind of answer; checking
   `isPublished` first, a throw left on purpose; storefront kinds sent `openAccount` with the collaborators as
   arguments, or calling the processor back; the names *application*, ambiguous beside the apps, *opening*,
   *submission* and *pending account*, and `make()` and `for()`.

## Specs

First, a refactor under a green bar: the processor sends a `DeliverableRequest` prepared by `PaymentAccountRequests`.

The use case (`test/src/ordering/creates-payment-accounts/creates-payment-accounts.spec.ts`)

1. a registration whose storefront was erased before its account is created is recorded failed, no account made; the
   fake learns `erase(vendorId)` in a preparation; the red fails on the poll's `StorefrontNotPublishedError`, the bug
   itself. Green: `UndeliverableRequest`, chosen by the fake

The api (`apps/api/src/app/ordering/`, through `VendorApi` and `OperatorApi`)

2. a registration started while Stripe is unreachable, its vendor erased meanwhile, is recorded failed, Stripe still
   unreachable: an undeliverable request never asks it; Stripe down widens the window in practice, and the first drain
   failing on it puts the erasure before the processor's next try. The red fails on the same throw. Green: `MarketDaysPaymentAccountRequests` translating Market Days' missing subdomain into an
   `UndeliverableRequest`

Not written: a later registration no longer held back, following from the poll not throwing; the scenario, item 6's.

Then a wide refactor sweep. Left for Code quality: `DeliverableRequest` still choosing by `createFor`'s `'refused'`.
