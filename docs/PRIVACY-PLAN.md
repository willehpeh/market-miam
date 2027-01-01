# Privacy & RGPD — Status & Remaining Work

Scope: personal data the **product** processes. The marketing site is covered separately
— `docs/WEBSITE-PLAN.md` §3, and `/mentions-legales` deliberately describes only the
Tally lead form. Nothing on that page covers vendor accounts, and it shouldn't.

Already decided, don't re-open: crypto-shredding for erasure (ADR 0025), Auth0 as
identity provider (ADR 0021).

## Personal data actually held today

| Data | Where it lives | Erasure route |
|------|----------------|---------------|
| Vendor email | Auth0; `VendorRegistered` payload (encrypted); `VendorInvited` payload (encrypted, from admin slice 4, ADR 0060); Brevo's logs of the login emails (30 days) | Key shred + Auth0 user delete; Brevo's logs lapse after 30 days |
| Storefront `name`, `description`, `phone` | `StorefrontInformationEdited` payload (encrypted); `vendor_storefront_views` (plaintext) | Key shred; row dropped on `VendorErased` (ADR 0058) |
| Vendor legal identity (SIRET, dénomination, adresse, email, phone, TVA, médiateur, société) | `VendorLegalIdentityProvided` payload (encrypted under `{vendorId}:legal`); `vendor_legal_identity_views` (plaintext) | Row dropped on `VendorErased`; `:legal` key shredded 5 years after erasure (ADR 0056) |
| Website form leads (nom, mail, marchés) | Tally only — never enters the event store | Delete the Tally response |

Registries of encrypted fields: `packages/vendors/src/vendor/vendor-personal-data-fields.ts` and
`packages/market-days/src/market-days-personal-data-fields.ts`.
No customer accounts exist — `customer-storefront/` is a read-side query, not a subject.

Customers' data came with ordering. Each storefront has its own policy at `/confidentialite`, provisional since
2026-12-28 and unread by a lawyer (brief C1), where the vendor answers for the sale and Market Miam for the ordering
service, as the one contact:

| Data | Where it lives | Erasure route |
|------|----------------|---------------|
| Customer's first name, email, collection code | `OrderPlaced`, `OrderNotPlaced`, `PaymentTaken` payloads (encrypted under the market day's key) | Key deleted at midnight, Paris time, on the market's date; backups 7 days more |
| Customer's email | Brevo's logs of the order's emails | 30 days |
| Customer's email, first name, payment | Stripe, on the vendor's account | Stripe's own periods; out of reach |
| The order: dishes, amounts, times, Stripe's IDs | Ordering's events and views, in clear | Announced as ten years, accounting records; nothing cuts the IDs yet (backlog) |

The art. 30 register gains an entry for orders, and Stripe joins the sub-processor register.

## Remaining

### 1. Vendor-facing privacy policy — needed before the first vendor registers

**Drafted and published, and not yet reviewed by a lawyer**: no Market Miam text has been, and the
lawyer brief asks for a full read of all of them (`docs/ordering-board/avocat.html`, E1). It ships with
the storefront mentions légales (`docs/MENTIONS-LEGALES-PLAN.md`), along with a second policy for
storefront visitors. The sub-processors are Render, Auth0, Cloudinary and Honeycomb. Tally is out, because only the pilot form
uses it and the website's policy already covers that form. Brevo joined them on 2026-10-31, as Auth0's
email provider for the login emails, and the published policy has named it since the same day: its
row, its 30-day retention and a transfer sentence narrowed to the US providers
(`docs/ordering-board/avocat.html`, C4).

Not a copy of the website one. What actually differs:

| | Website page | Vendor policy |
|---|---|---|
| Subjects | Prospects who filled the form | Registered vendors |
| Legal basis | Intérêt légitime (prospection B2B) | Exécution du contrat |
| Retention | 3 ans après le dernier échange | Durée du compte + délais légaux |
| Sub-processors | Tally, Render | Render, Auth0, Cloudinary, Honeycomb, Brevo |

Include one plain-French sentence on irreversibility — *la suppression est définitive :
vos informations deviennent illisibles dans le service, puis, sous 7 jours au plus, dans les sauvegardes*. Seven days
covers Render's recovery window, 3 days on Hobby and 7 on Pro, and a manual export, kept 7 days
(render.com/docs/postgresql-backups, read 2026-12-26).
State the consequence, never the algorithm: no "AES", no "clé", no "chiffrement" in
user-facing text. The precise claim belongs in ADR 0025, which is versioned and can be
corrected; a public page can't be, and ADR 0025 already names a case where a blanket
claim would go stale (customer PII landing in vendor streams).

### 2. Registre des traitements (art. 30)

Required. The under-250-employees carve-out in art. 30(5) doesn't apply: it lifts only
for processing that is *occasional*, and running vendor accounts is continuous. One
CNIL-style table, kept as a file, not published. Entries: website prospection, vendor
accounts, storefront publication, and the vendor legal identity. The legal identity has *obligation
légale* as its basis and is kept for the page's life plus 5 years (ADR 0056). Each needs finalité, base légale, catégories de
personnes et de données, destinataires, transferts hors UE, durée de conservation, and
the art. 32 security measures — which is where crypto-shredding gets written down.

Drafted 2027-01-01 from this plan and the two policies, with the sub-processor register of §3, as one workbook
kept outside the repository, which is public; its points to confirm are marked, the owner's to review. Read that
day: Stripe's, Honeycomb's, Render's, Brevo's and Tally's DPAs are published and need only a dated copy; Auth0's
and Cloudinary's for a free plan were not established; Better Stack is not in §3 and is to check. Cloudflare,
which carries the traffic, is Render's sub-processor, not Market Miam's: there is no account with it (the owner,
2027-01-01).

### 3. Sub-processor register + DPAs

Render, Auth0 (Okta), Cloudinary and Honeycomb for the product, all US companies; Brevo
(France, EU-hosted) for the login emails since 2026-10-31; and Tally (Belgium) for the website's
form. Each US one needs its transfer basis recorded — the same gap `/mentions-legales` now
discloses in prose for Render.

**Transfer bases checked on 2026-09-23.** The vendor product's four US sub-processors are all
**Active** on the DPF register (EU-US, plus the UK and Swiss extensions): Render, Auth0, LLC
(covered under Okta), Cloudinary Inc. and Hound Technology Inc. (Honeycomb). The SCCs in each DPA
are the fallback if the DPF falls. Log retention: Render 7 days (Hobby), Auth0 1 day (Free),
Honeycomb 60 days, Cloudinary up to 1 year (90 days online), Brevo 30 days (a rule on transactional
logs and email previews, set 2026-10-31; its default is forever). The DPAs themselves are still
to be filed, Brevo's included. Brevo hosts in the EU (GCP Belgium and OVH France, by its own forum),
so Market Miam transfers nothing to it; its own sub-processors, some reportedly American, are its DPA's
business — read that list when filing it. Its legal entity is the French one: its terms of use of
1 October 2025, whose appendix 3 is the DPA, name Brevo SAS, RCS Paris 498 019 298 (read 2027-01-01).

## Open questions

- **The storefront phone is published, by design.** It renders on the public storefront,
  so it's personal data the vendor is deliberately exposing. Say so at the point they
  type it, not only in a policy — a sole trader typing a mobile number should know it
  lands on a public page.
- **Decided (2026-08-02): `description` counts as personal data** — vendors are sole
  traders, so free text about the business is text about the person. The art. 30 entry
  claims it as such; the encryption already matches.
- **Decided (2026-08-02): the address field was dropped** — ADR 0025's context was ahead
  of the implementation (noted there); no address exists in the code or events, and the
  register must not claim one. **Reopened by ADR 0054**: LCEN obliges the
  vendor to publish one, so an address returns as part of the legal identity — with
  *obligation légale* as its basis, not contrat. Its own art. 30 entry, not a revision of
  this line's history.
