# 0080. Vendors is a context; a context publishes a language, and the api does the asking

Date: 2026-12-20 · Status: Accepted

Amends ADRs 0048, 0066 and 0070. Builds on ADR 0031 (a domain service takes answers) and ADR 0058 (erasure is an
event).

## Context

Market Days held two things: the vendor's trade (the storefront, the catalogue, the schedule, the day) and the
vendor's standing with the platform (invitation, registration, the account, erasure, the legal identity, the
subdomain). The second has the operator as its actor and a lifecycle of its own, and Ordering needed it too.

Splitting it showed three kinds of crossing, each handled differently until now: a command that needs a fact to
decide, a read that decorates its answer with another context's facts, and a reaction to something that happened.

## Decision

**Vendors is a bounded context**, `packages/vendors`, with its `VendorsModule` in the api. The storefront stays in
Market Days. Event types and `vendor-{id}` streams keep their names.

**A context publishes a language.** `vendors-published-language`, tagged `type:published-language`, holds the
event types other contexts may react to: `VendorRegistered` and `VendorErased`. A context may depend on any
published language package, never on another context. A reaction lives in the context that reacts:
`OpensStorefronts` and the storefront view's projection stay in Market Days and import the event.

**Asking is the api's work.** A read answers its own context's facts, by vendor. Where an answer needs two
contexts, the place that already combines them does it: `public-storefront/`, Ordering's adapters, a controller.
Vendors' queries for that are `FindVendorAtSubdomain`, `FindSubdomainOfVendor`, `FindLegalNotice` and
`FindVendorLegalIdentity`. In each api folder that crosses, `ordering/`, `market-days/` and
`public-storefront/`, lint names the queries it may import from another context; `vendors/` imports none.

**A port only where a command decides.** Publishing a storefront and setting VAT rates ask
`VendorLegalIdentities` and `VendorSubdomains`, Market Days' ports, which the api answers from Vendors' queries
`HasCompleteLegalIdentity` and `FindVatRegimeOfVendor`. Those two rehydrate the vendor from its stream, so a
vendor who provides the legal identity and publishes at once is not refused by a lagging view.

**A value that crosses is plain, and each context has its own object for it.** The VAT regime crosses as a
string. Vendors' `VatRegime` validates it, and a vendor charging VAT enters their VAT number, which `VatNumber` checks
(2027-01-01; derived from the SIRET before); Market Days' refuses rates under the
franchise or before a regime is declared; Ordering's `VatStanding` decides whether a vendor takes orders and whether
its lines carry a rate.

**Ordering decides whether a vendor takes orders**, from the regime Vendors answers and whether Market Days holds
a usual VAT rate. `FindLiveMarketDay` no longer reads the legal identity.

**Each context lists its own encrypted fields**, and the api joins the lists. The vendor's key still encrypts
both contexts' events, so one erasure shreds both.

## Rejected

- The vendor's lifecycle in the shared kernel: it decides, and the kernel holds only what contexts agree on.
- `VatRegime` or `Siret` in the kernel: a rule or a value one context uses.
- A bridge package from Vendors to Market Days: the published language lets the reacting context hold its
  reaction. `market-days-to-ordering` went the same way: `ForwardsMarketDayClosures` is Ordering's, importing
  `MarketDayClosed` and `MarketDayReopened` from `market-days-published-language`.
- Published events consumed by name, or at a second entry point of the context's package: nothing the compiler
  or Nx's tags check, and the entry point makes every change in Vendors affect its readers.
- Integration events apart from the internal ones: freedom to reshape two payloads that are a vendor and an
  instant.
- Ports in Market Days for the subdomain and the legal notice of a read: a context fetching another's facts
  only to pass them on.
- Market Days keeping read models of the subdomain and the legal identity: a second copy of personal data to
  erase.
- A view behind the commands' port: publishing just after providing the legal identity could be refused.

## Consequences

- Where an answer combines two contexts, the api's specs are its only check; the use-case specs cover each half.
- `FindLiveMarketDay`'s caller makes one more read, of the vendor's stream, at each checkout and sweep.
- A published event's shape is its context's internal shape: changing it fails its readers' compile.
