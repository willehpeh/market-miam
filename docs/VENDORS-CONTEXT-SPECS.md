# The Vendors context: decisions and specs

Temporary: deleted when the item lands. Decided with the owner on 2026-12-20.

## Decisions

1. **A `vendors` context** (`packages/vendors`): invitation, registration, the Auth0 account, erasure, the legal
   identity with its view, and the subdomain with its registry. The storefront stays in Market Days. Event types and
   `vendor-{id}` streams keep their names.
2. **`VatRegime` does not move to the kernel.** The plain value crosses; Vendors keeps `VatRegime` with
   `vatNumberFor(siret)`, and Market Days has its own `VatRegime` with `allowRates()` and the two refusals about
   setting rates.
3. **Vendors publishes two events**, `VendorRegistered` and `VendorErased`, in a types-only package,
   `vendors-published-language`, tagged `type:published-language`. A context may depend on any published language
   package, never on another context. A context that reacts imports the event: `OpensStorefronts` and the storefront
   view's projection stay in Market Days. No bridge package.
4. **`PostalCode`, `Town` and `InvalidPostalCodeError` move to `common`.**
5. **Asking is the api's work.** Market Days' reads answer by vendor, without Vendors' data; `public-storefront/`,
   Ordering's adapters and the storefront controller ask each context and combine. A port only where a command
   decides: `VendorLegalIdentities`, answered by the api over Vendors' stream queries, so publishing and setting VAT
   rates stay consistent.
6. **The api has a `vendors/` folder with its `VendorsModule`.** Routes do not change. An adapter is named for its
   source (`VendorsLegalIdentities`).
7. **Vendors' queries:** `FindSubdomainOfVendor` and `FindVendorLegalIdentity` move; `FindVendorAtSubdomain(subdomain)`,
   `FindLegalNotice(vendorId)` answering a `LegalNotice` (the storefront's field stays `editeur`),
   `HasCompleteLegalIdentity(vendorId)` and `FindVatRegimeOfVendor(vendorId)` are new, the last two read from the stream.
   `FindVatRegimeOfVendor` answers none before a regime is declared, and Market Days' adapter raises
   `VatRegimeNotDeclaredError`.
8. **Ordering decides whether a vendor takes orders** (decided 2026-12-19, built here): from the VAT regime Vendors
   answers and whether Market Days holds a usual VAT rate; under the franchise, lines carry no VAT rate.
9. **It lands in steps, each a commit under a green bar**, and on `main` as one item.

## Rejected

- The vendor as a shared kernel concern: the lifecycle decides, and the kernel holds only what contexts agree on.
- `VatRegime` or `Siret` in the kernel: a rule or a value only one context uses.
- A `vendors-to-market-days` bridge: a published language package lets the reacting context hold its reaction.
- A second storefront event recorded on erasure: a fact the log already holds.
- Published events consumed by name, or declared at a second entry point of the context: nothing a compiler or Nx's
  tags can check, and the entry point makes every change in Vendors affect its readers.
- Integration events apart from the internal ones: freedom to reshape two payloads that are a vendor and an instant.
- Ports in Market Days for the subdomain and the legal notice: a context fetching another's facts to pass them on.
- Market Days' own read models of the subdomain and the legal identity: a second copy of personal data to erase.
- A view behind the port: publishing just after providing the legal identity could be refused.
- A published surface for Market Days and Ordering now: a follow-up item.

## Steps

1. `PostalCode`, `Town` and `InvalidPostalCodeError` to `common`.
2. Vendors' new queries, one red each, as use-case specs:
   - `FindVendorAtSubdomain` answers the vendor at a subdomain, and none for an unknown one;
   - `FindLegalNotice` answers the notice; none before the identity is provided; no VAT number under the franchise;
     the company block only for a société;
   - `HasCompleteLegalIdentity` answers from the stream;
   - `FindVatRegimeOfVendor` answers the regime, and none before it is declared.
3. Market Days' reads by vendor, combined in the api, one at a time: the customer storefront, the stall, the vendor's
   storefront screen, then `FindVendorPublishingAt` deleted. The api specs pin each combined answer.
4. Market Days' own `VatRegime`; the port's adapter in the api over the two stream queries.
5. `vendors-published-language` with the two events, imported by `OpensStorefronts` and the projection.
6. The list of encrypted fields split by context.
7. The folders to `packages/vendors`, its tags and ADR 0070's rule.
8. `VendorsModule` and `vendors/` in the api.
9. The sweep; then a new ADR, ADRs 0048, 0066 and 0070 amended, the structure review, and two backlog lines:
   `ForwardsMarketDayClosures` into Ordering over Market Days' published language, and the api's adapters held to
   published surfaces.
