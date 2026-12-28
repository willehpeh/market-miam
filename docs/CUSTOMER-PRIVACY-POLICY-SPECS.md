# The customers' privacy policy: specs

Temporary: deleted when the item lands. Grilled on 2026-12-28.

## Decisions

1. **Each is responsible for its own part.** Market Miam for the ordering service (first name, email, code, emails,
   technical traces), the vendor for the sale (the order, the payment on their Stripe account, their books). Market
   Miam is the one contact. Rejected: the vendor responsible and Market Miam acting for them, the weakest claim since
   Market Miam decides what is collected and the vendor never sees the email, and a contract with each vendor; joint
   responsibility, a written arrangement with every vendor. The lawyer's C1 may change it.
2. **The order's record is kept ten years, as accounting records.** Stripe's identifiers cut at that age, to build
   later. Rejected: as long as the vendor's account, no fixed period; the identifiers cut after four months, work
   now and a late refund or dispute losing its order.
3. **Its own page on each storefront, named for the vendor**, at `/confidentialite`, linked from the footer, the basket
   and each email. Shown for information: no box to tick, the order resting on the contract and not on consent, and no
   version check at checkout. Rejected: a section of the mentions légales, as today; one page on `marketmiam.fr`,
   which cannot name the vendor.
4. **Deployed now, marked provisional**, as the CGV are. The gate stays: no live payments before the lawyer has read
   it. Rejected: kept off `main` until then, the false sentence staying up; counting the provisional text as the gate.
5. **Requests go to `contact@marketmiam.fr`**, answered by hand within a month, the requester known by their order's
   link. The page states the limits: details unreadable from midnight, the payment's record with Stripe and the
   vendor. Rejected: a button erasing one order's details, work for a right midnight already grants; sending requests
   to the vendor, who holds no email and no tool.

## Specs

1. A storefront with a legal identity shows the privacy policy at `/confidentialite`, naming that vendor for the sale
   and Market Miam for the service.
2. A storefront with no legal identity shows no policy, as it shows no mentions légales.
3. The page is not indexed by search engines.
4. The footer links the policy wherever it links the mentions légales.
5. The basket links the policy beside the name field, with nothing to tick.
6. The mentions légales no longer say the storefront takes no orders: their *Confidentialité* section points to the
   policy, and the basket's sentence leaves *Cookies* for it.
7. Each email to a customer carries the policy's link, for their vendor's storefront.

The text is read by eye, not asserted. Screenshots before and after for the footer, the basket and the mentions
légales.

## With it

- The lawyer's brief: the first name, in its summary and C1; the page as annex 1; the identity check by the order's
  link as a question.
- `docs/ORDERING-PLAN.md`'s row on what Checkout collects; `docs/PRIVACY-PLAN.md`.
- Backlog: Stripe's identifiers cut from orders at ten years; whether the Express Dashboard shows a payment's email.
