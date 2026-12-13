# 0054. Vendor legal identity: the storefront's mentions légales

Date: 2026-09-03 · Status: Accepted · Amended 2026-09-23 by [0056](0056-legal-identity-outlives-erasure.md) — the legal identity outlives erasure by 5 years under its own key, and carries its own phone · Amended 2026-10-13 — evidence of the médiateur warning, and what the form prefills · Amended 2026-12-04 — the médiateur is required

## Context

LCEN 2004-575 art. 6-III-1 and art. 19 oblige a professional publishing online to
identify themselves. A vendor writes their storefront's name, description, dishes
and prices, so **the vendor is the éditeur** of `chez-mohamed.example.fr`; Market
Miam is the intermediary, and appears only in the hébergeur block. As host we
separately owe art. 6-II — holding vendor identity and releasing it on lawful
request — which today we cannot do: we hold a phone number.

`StorefrontInformationEdited` carries `name`, `description`, `phone`. `name` is
the enseigne, not a legal name. The address was deliberately dropped
(`PRIVACY-PLAN.md`); ADR 0024 froze the registration email as an administrative
snapshot, not a publishable contact. So no storefront can carry a compliant
notice, and `docs/archive/VENDOR_REGISTRATION_AND_PII.md` already names the gap:
"a distinct profile event carrying address/postcode is still future".

A reading of the texts, not advice. R616-1's exact wording is worth a
professional's confirmation before it goes to pilot vendors.

## Decision

**The data is Market Days, not Billing.** Three arguments, any one sufficient:

- *Purpose.* Here these facts exist **to be published** — vendor-authored, gating
  publication, the vendor's infraction if wrong. In Billing the same-looking
  facts exist to **invoice a customer**, authored by us, with Stripe as system of
  record (ADR 0048). Same spelling, two facts.
- *Direction.* ADR 0048 forbids `market-days` depending on `billing`. Putting the
  notice in Billing makes rendering a public page depend on the context that
  takes money — and a self-hosted AGPL instance with no Stripe still owes LCEN.
- *Retention.* ADR 0048 keeps invoices (~10 years) outside per-vendor shredding.
  The notice shreds *with* the vendor, because erasure deletes the subdomain row
  → 404 (ADR 0031) and the page stops existing. Opposite lifecycles.

Billing will hold a duplicate billing identity, captured at Stripe Checkout. That
duplication is correct; Billing reading `vendor-{vendorId}` to invoice is not.

**It lives on `Vendor`, not `Storefront`.** `ProvideVendorLegalIdentity` →
`VendorLegalIdentityProvided` on `vendor-{vendorId}`, full-state payload (ADR
0024). It is the identity of the business, stable across whatever the shop window
does; `Storefront` holds presentation. This *supersedes* an earlier working note
placing it on `Storefront`.

**Completeness is a fourth readiness contributor** (ADR 0031's table), reached
the way Catalogue and Calendar already are — no new mechanism:

| Contributor | Query | Reason |
|---|---|---|
| Vendor | `hasCompleteLegalIdentity()` | `legal` |

**Fields asked of every vendor:**

| Field | Basis | Note |
|---|---|---|
| SIRET (14) | identification | four fields derive from it |
| Dénomination légale | LCEN 6-III-1 | the person, not the enseigne |
| Adresse professionnelle | LCEN 6-III-1 | |
| Email de contact public | LCEN art. 19 | **not** the Auth0 one; default it, don't reuse it |
| Téléphone | LCEN art. 19 | ~~reuse `phone`~~ its own copy, prefilled from `phone` (ADR 0056) |
| Régime TVA (assujetti / franchise) | | drives the TVA line |
| Médiateur : nom + site | C. conso. L616-1, L612-1 | required since 2026-12-04 — see the last amendment |

Only if a société: forme juridique, capital social, ville du greffe (RCS),
représentant légal (→ directeur de la publication). For an EI capital does not
exist and the directeur is the vendor; derive both.

**Derived, never typed:** SIREN = SIRET[0..9]; TVA = `FR` + clé + SIREN where clé
= `(12 + 3 × (SIREN mod 97)) mod 97`; dénomination / adresse / forme juridique /
ville du greffe prefilled from `recherche-entreprises.api.gouv.fr` (open data, no
key). Manual fallback for vendors under Sirene non-diffusion, which returns
nothing for them. Onboarding is then: type SIRET → confirm → email, TVA,
médiateur.

**Accessible, never on request.** Art. 19's *accès facile, direct et permanent*:
a dedicated SSR route under the storefront parent, linked from `StorefrontFooter`
— already mounted on both pages — in text, not an image or a PDF.
`RenderMode.Server` on `**` covers it. Art. 6-III-2's anonymity carve-out is for
non-professional éditeurs and does not reach a traiteur.

**No CGV, no rétractation block.** Nothing is sold on the page; a phone order's
information duty lands on the call. Prices stay TTC (L112-1), with `TVA non
applicable, art. 293 B du CGI` beside them under franchise.

**Price display, which ADR 0052 deferred and 0053 reopened.** 0052 closed the
question by quoting nothing on the carte; 0053 puts catalogue prices back there
by default, so it is live again. L112-1 asks that the figure shown be the price
actually charged, TTC. A carte price and a trading market's price can now differ
for one dish on one storefront (ADR 0052's override rule), which is the exposure
— not the carte carrying prices at all. Resolved by wording, not by a gate: the
carte is labelled as indicative and the market's list governs. That labelling is
a publication requirement of this ADR, not a copy preference. **No EU ODR link** —
that platform closed 20 July 2025. No insurance line: traiteur has no mandatory
insurance under L111-2 c. conso. Allergens (INCO 1169/2011) stay a point-of-sale
duty and move onto the page only if a sale is ever concluded there.

## Consequences

- Every field enters `vendorPiiFields`. Its retention basis is *obligation
  légale*, not contrat — the erasure right does not reach it while the page
  lives, and the 404 on erasure is what makes shredding it coherent. Record this
  in the art. 30 register (`PRIVACY-PLAN.md` §2) as its own entry.
- **The médiateur is warned, not required** *(superseded 2026-12-04: required, last amendment)*. L616-1 obliges the *vendor* to
  name one on their own supports. It is not part of the LCEN notice, so a
  storefront without it still carries a complete art. 19 page, and the
  infraction — L641-1, up to 3 000 € personne physique / 15 000 € morale,
  DGCCRF — is the vendor's. Most have no subscription (~50–100 €/yr; CM2C,
  Medicys, AME), and one who finishes catalogue and schedule then hits a paid
  prerequisite abandons. Name the exposure, link the three, keep evidence of
  the warning.
- A storefront privacy section is now owed too. The CDN fonts and icons that
  blocked it are self-hosted since 2026-09-03; Cloudinary (US) serves the photos
  and stays disclosed.
- The hébergeur block is a constant: Market Miam, then Render — as
  `mentions-legales.astro` already reads.
- Art. 6-II is satisfied as a side effect: we hold what a request would ask for.
  *(2026-09-23: only while the account lives — décret 2021-1362 extends it 5 years
  past closure; ADR 0056.)*

## Rejected

| Option | Why not |
|---|---|
| The notice on request, or by email | Art. 19 says *facile, direct et permanent*; all three fail |
| Market Miam's own mentions covering the storefronts | We are not the éditeur of vendor content; identifying ourselves does not identify them |
| The fields in Billing | Inverts ADR 0048's seam; a Stripe-less deployment still owes LCEN |
| The fields on `Storefront` | It holds presentation; the legal identity outlives the shop window and is what Billing would later duplicate |
| Requiring the médiateur | Enforcing the vendor's own L616-1 duty at the cost of onboarding; the notice is complete without it *(reversed 2026-12-04)* |

## Amendment (2026-10-13): the form (plan slice 5)

- **Evidence of the médiateur warning is the form's gate.** An empty médiateur can only be sent
  once the vendor ticks an acknowledgement of their L616-1 duty and the fine, next to links to
  CM2C, Medicys and AME. So every `VendorLegalIdentityProvided` with `mediatorName: null` is
  dated evidence the warning was shown, read with the form's git history. The tick starts
  unticked on each edit. Rejected: a field on the event (schema change to a live event), a
  separate acknowledgement event (a second command for one checkbox).
- **Prefill covers dénomination, adresse and EI vs société.** recherche-entreprises gives the
  forme juridique only as a code, and neither capital nor ville du greffe; the vendor types them.
- **The contact email is not defaulted.** The vendor app doesn't hold the login email, and a
  vendor's login is often not the address they publish. Required, empty, with a hint.

## Amendment (2026-12-04): the médiateur is required

- **Every legal identity names a médiateur, with its site.** `Mediator` refuses neither with
  `MissingMediatorError`, half of one with `IncompleteMediatorError`. L612-1 binds every sale to a
  consumer, the stall's included, so a vendor without one was already in breach; with online
  ordering, the customers' CGV name the médiateur (`docs/CGV-CLIENTS.md`, article 12) and cannot be
  written without one.
- **The form's L616-1 tick goes**; the médiateur's name and site are required, and the links to
  CM2C, Medicys and AME stay while none is named. The 2026-10-13 evidence rule ends with it.
- **Identities recorded without one stay readable.** The event and the views keep `mediatorName:
  null`; the storefront takes no orders from such a vendor, since it cannot write their terms of
  sale, and the vendor is asked again at their next edit.

## Amendment (2026-12-13): the address in parts

- **`VendorLegalIdentityProvided` carries `street`, `codePostal` and `town`** in place of one
  `address`, so Stripe's account token can take them as its own parts. `BusinessAddress` holds a
  `Street`, and the market's `PostalCode` (five digits, `InvalidPostalCodeError`) and `Town`. Each
  part is sealed under the legal key, as every other field.
- **The storefront's mentions légales show one line**, *12 rue des Halles, 92330 Sceaux*, joined by
  `FindCustomerStorefront`.
- **The form asks for each part**, *Numéro et voie*, then *Code postal* and *Ville* side by side, a
  code postal of five digits. The company registry fills all three: recherche-entreprises' `adresse`
  ends with the establishment's `code_postal` and `libelle_commune`, so the street is `adresse`
  without them, and the whole `adresse` when it ends otherwise.
- **The name asked for is the *Dénomination***, not a *dénomination légale*, which no text names: a
  société's dénomination sociale, or an entrepreneur individuel's name followed by EI, as the hint
  under the field says with an example. The registry's name for an EI is prefilled with EI after it.
  Read from Code de commerce L526-22 and R526-26 unverified; the lawyer's D5 asks.
- **No event held a one-line address**, the live client not having given their mentions légales,
  so no reader handles the old shape.

Builds on ADRs 0009, 0024, 0025, 0031, 0045, 0046, 0048, 0052, 0053.
