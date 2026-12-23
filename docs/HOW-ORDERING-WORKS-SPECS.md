# The storefront's explanation of ordering: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, *Now*).

Decisions, 2026-12-23:

1. **An order is a "demande" until the stall accepts it**, after the button only: the customer's follow-up page,
   the basket's alerts, the emails, and the vendor's side. The button (*Commander et payer*), the CGV line and the
   withdrawal notice keep their wording, which is the lawyer's (L221-14; `docs/CGV-CLIENTS.md`, *Left to the
   lawyer*). The model CGV already conclude the sale on the stall's acceptance (article 5) and say "commande"
   throughout; one sentence added to article 5 says the order is called a "demande" on the storefront and in the
   emails until accepted (version of 23 December 2026), and the explanation's page says the same in plain words.
   Rewording the CGV themselves is left to the lawyer's review.
2. **The steps are said in the basket, above the button, and at length on a page** (`/comment-ca-marche`).
   Rejected: the page alone, which those who need it will not open; the basket alone, with nowhere for the less
   happy cases.
3. **Four steps**, Stripe's page being its own, since the obligation to pay is taken on its *Payer*: the button
   leads to the payment page; validating the payment commits to pay if the stall accepts, the card held, not
   charged; the stall accepts or refuses within 10 minutes; accepted, the card is charged and the code sent.

Specs:

- The basket sheet lists the steps before the order button, which they describe.
- The sheet leads to the explanation's page.
- The page shows at its address, with a heading, kept out of search engines; it leads to the stall's CGV and back
  to the storefront.
- The customer's order page leads to it while the answer is awaited.

On screenshots at 390 and 1280: the sheet with its steps, the page. The wording is the owner's to read.
