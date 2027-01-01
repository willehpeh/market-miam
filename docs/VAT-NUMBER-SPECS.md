# The VAT number, entered by the vendor

Temporary: the specs and decisions of backlog item 2 (*Important*), deleted when it lands.

## Decisions (2027-01-01)

- a vendor charging VAT enters their VAT number in the legal identity form, prefilled with the one computed from
  their SIRET; the recorded number is the one entered. Today the number is computed at each save and never shown
- accepted: `FR`, two letters or digits, then the nine digits of the vendor's own SIREN; spaces ignored, recorded
  without spaces and in upper case
- the field shows only when *Assujetti à la TVA* is chosen, and is required then; under the franchise no number
  is recorded
- in the form the number follows the SIRET until the vendor edits it, then is left alone; a saved identity
  reopens with its recorded number, counted as edited only if it differs from the computed one
- vendors already registered keep their recorded number until they next save
- the read route answers the number to the vendor app, which it strips today
- rejected: showing the computed number read-only, which no one could correct without a deploy; the key having
  to match the computed one; any EU number; the field shown under the franchise; an optional field
- not verified: that the formula gives every French business its number, and that keys with letters exist in
  practice. Stripe does not follow a change made here, as for the rest of the identity

## Wordings (agreed 2027-01-01)

- label: *N° de TVA intracommunautaire*
- hint: *Calculé à partir de votre SIRET. Corrigez-le si le vôtre est différent.*
- error, for a wrong shape or another SIREN: *Ce numéro n'est pas valide : FR, 2 caractères, puis les 9 chiffres
  de votre SIREN.*
- shown grouped, `FR 44 732829320`
- the storefront, the CGV and the receipt keep their words

## Specs

`test`, the Vendors use case:

1. A vendor charging VAT who provides a number has that number recorded, not the computed one.
2. A number whose SIREN is not the SIRET's is refused, with its own error.
3. A number not in the French shape is refused: no `FR`, a wrong length, a key that is not two letters or digits.
4. A vendor charging VAT with no number is refused.
5. Under the franchise no number is recorded, whatever was sent.
6. A number entered with spaces or in lower case is recorded without spaces, in upper case.

Api:

7. The legal identity route takes the number and answers it on the read; the refusals answer 400. Wiring only.

Vendor app:

8. The field shows only when *Assujetti* is chosen, prefilled from the SIRET.
9. The number follows the SIRET until the vendor edits it, then stays.
10. A saved identity reopens with its recorded number.
11. An invalid number is flagged by role and nothing is saved.
12. Feature spec: the number travels in the save and comes back on load.

## Where the build stands

The twelve specs are built on the branch; nothing is on `main`. CI's steps on the affected projects, the container
specs and the scenarios passed on 2027-01-01. How it was built, for the owner to question:

- the command takes the number as the vendor typed it; `VatNumber` refuses a wrong shape with
  `InvalidVatNumberError` and another business's SIREN with `VatNumberOfAnotherSirenError`; a vendor charging VAT
  with none is refused with `MissingVatNumberError`. The api answers each as a 400, through the existing filter
- the api no longer computes a number: `Siret.vatNumber()` is gone, the form computes the prefill
- the route's body must carry `vatNumber`, a number or null: a vendor app loaded before the deploy and saving after
  it is refused until reloaded
- in the form, a number the vendor never touched is held as "follows the SIRET"; an emptied field is an edit, and is
  refused
- the reds of specs 2 to 6, and of 8 to 11, were each written and seen failing together, then turned green together
- two small functions remain beside the form, choosing the computed number or the typed one

At the end: a refactor sweep; `docs/MENTIONS-LEGALES-PLAN.md` and ADR 0080 amended where they say the number is
derived; this file and the item deleted.

Wordings are checked by hand against the mock-up, never asserted by a spec.
