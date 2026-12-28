# Message to Stripe support

The follow-up to paste into the support thread opened on 2026-12-28, whose automated reply answered three of five
questions from Stripe's docs (`docs/ORDERING-PLAN.md`, *Open*, Q5; *Connect setup*; ADR 0067). It asks a person the two
the docs leave open; its question 1 was answered the same day (plan, Q5), its question 2 was not. Delete this file once Stripe has answered and the plan holds the answers.

```
Thank you, that was very helpful, and questions 2, 3 and 5 are now settled.

Two questions are left where the documentation gives no answer, so could this
conversation please be passed to a person on the Connect or payments team?

1. Capturing a valid hold. Take a PaymentIntent on a connected account (direct charge,
   capture_method=manual) that is requires_capture, neither expired nor cancelled, and
   captured for the authorised amount or less. Can Stripe or the card's issuer still
   refuse that capture for good? If so, for which reasons, and is the error returned by
   the capture call the only signal, with no event?

2. The business URL. Each vendor's account is created with its storefront on the
   platform's domain as its business URL, for example https://banthai.marketmiam.fr.
   Before the account goes live, the page will show the vendor's name, what they sell,
   their contact details and their terms. Does the live review accept such a URL for a
   vendor with no website of their own, or is a domain owned by the vendor expected?

A short yes or no on each, from someone who knows how it works in practice, would be
enough.

Many thanks!
```
