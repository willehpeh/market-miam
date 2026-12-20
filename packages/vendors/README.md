# vendors

The Vendors context (ADR 0080): a vendor's standing with the platform. Invitation, registration, the sign-in
account, erasure, the legal identity and the subdomain.

## What's here

- **Aggregate** — `Vendor`, rehydrated from its `vendor-{id}` stream.
- **Commands** — `invite-vendor`, `register-vendor`, `provide-vendor-legal-identity`, `assign-subdomain`,
  `record-vendor-account-opened`, `record-vendor-account-closed`, `erase-vendor`.
- **Processors** — `OpensVendorAccounts`, on `VendorInvited`, opens the sign-in account through the `VendorAccounts`
  port and records it, or erases the vendor if it cannot; `ClosesVendorAccounts`, on `VendorErased`, closes it;
  `ErasesVendors`, on `VendorErased`, shreds the vendor's data key and frees their subdomain.
- **Read model** — `vendor-legal-identity-view`, in memory and on Postgres.
- **Queries other contexts are answered with** — `FindVendorAtSubdomain`, `FindSubdomainOfVendor`,
  `FindLegalNotice`, `FindVendorLegalIdentity`, and from the stream `HasCompleteLegalIdentity` and
  `FindVatRegimeOfVendor`. The api asks them; no context imports this package.
- **Ports** — `VendorAccounts` (the sign-in accounts, Auth0 in the api) and `SubdomainRegistry` (who holds which
  subdomain, in memory or on Postgres).

The events other contexts may react to, `VendorRegistered` and `VendorErased`, are typed in
`vendors-published-language`.

Builds on `event-sourcing`, `shared-kernel`, `common` and `vendors-published-language`.

## Testing

A `typecheck`-only Nx project, covered from the `test` project under `test/src/vendors/`.
