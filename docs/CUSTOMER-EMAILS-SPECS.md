# The customer emails, slice 1, the order received: specs

Temporary: `NEXT_BEHAVIOURS.md`, *Ordering*, item 3, points here; deleted when the slice lands. The customer's address
rides on `OrderPlaced`, encrypted under the day's key; nothing sends email from the api yet.

## Decisions (2026-12-19)

- The customer emails in six slices, each landing on its own: (1) the order received, with the plumbing; (2) the
  order ending unpaid: refused, no answer in time, cancelled, withdrawn; (3) paid, with the code; (4) handed over,
  with or without the code, and the no-show; (5) refunds; (6) the receipt, the seller's identity from Market Days'
  history. Rejected: the plumbing first with no email, built for emails not yet written; every email at once.
- Once per email by Brevo's idempotency key, a UUID made from the order's ID and the email's kind; a repeat within
  its 30 minutes answers 400 `duplicate_parameter`, taken as sent. A resend past 30 minutes, a crash then an outage on
  the market day, reaches the customer twice. Rejected: recording each email as an event, still twice on a crash
  between the send and the record; both.
- The words in the repo: each email a class building its subject, text and plain HTML. Rejected: Brevo's templates,
  outside review and specs.
- From the stall's name on `commandes@marketmiam.fr`, replies to the contact email of the vendor's mentions légales,
  none without one. Rejected: Market Miam no-reply; the stall's name with no reply.
- The order received says the plan's status line: the stall, the market, the day, the time it has to accept, the
  card only held; a *Suivre ma commande* button to the status page. Its lines and total stay on the page. Rejected:
  the lines and total, past the plan's rule; the link alone.
- Ordering reacts to `OrderPlaced` through a `CustomerEmails` port taking an `OrderReceived`, the stall's details from
  a `Stalls` port Market Days answers in the api. Rejected: the api alone, outside the use-case specs; growing
  `PublishedStorefronts` and `TradingDays`; recording the names in `OrderPlaced`.
- A timeout, a 5xx or a 429 throws and the subscription retries; any other 400 is logged and skipped. Rejected:
  retrying all, one bad address holding every email; skipping all, an outage losing them.
- An address no longer readable sends nothing. The email is a processor, never replayed by a rebuild.
- Checked against Brevo by a contract in its sandbox mode, nightly beside Stripe's, and by one send by hand settling
  whether the idempotency key holds for a single send and where it goes. Rejected: by hand only; nothing.

Found building (2026-12-19), put back to the owner:

- Ordering's contract with Market Days grows by one query, `FindStall(vendorId, marketId)`, answering the storefront's
  name and subdomain, the market's name and the legal contact, rather than three of Market Days' views.
- The stall carries its storefront's subdomain, which the status link needs and `OrderPlaced` doesn't record.
- The HTML escapes every value put into it, the vendor's names included.
- The market goes in brackets after the day, so the words agree with no vendor-written name.
- Before landing: `BREVO_API_KEY` set on Render, which the api now requires at boot; a key for the nightly contract as
  the `BREVO_SANDBOX_KEY` GitHub secret, without which the nightly's sandbox run fails.

## Specs

0. By hand: a send to the owner's address, twice under one idempotency key. Done 2026-12-19: the key, a UUID in the
   body's `headers` as `idempotencyKey`, holds for a single send; the first answered 201 with a `messageId`, the
   second 400 `{"code":"duplicate_parameter"}`. The sandbox mode's `X-Sib-Sandbox: drop`, in the same `headers`,
   answered 201. `commandes@marketmiam.fr` is an active sender; the key reads senders, not the account or domains.

Ordering use case, `test/src/ordering`:

1. An order placed emails its customer an `OrderReceived`: the address, the stall's and the market's names, the day,
   the time to accept by, the status link.
2. The reply address is the stall's.
3. A stall with none gives none.
4. An address no longer readable sends nothing.
5. An `OrderPlaced` handled twice emails the customer once.

API:

6. The order received's email: its subject, text and HTML, the link and the time in both.
7. The Brevo adapter sends the sender, reply-to, recipient, subject, text, HTML and the idempotency key.
8. A 400 `duplicate_parameter` counts as sent.
9. A timeout, a 5xx or a 429 throws.
10. Any other 400 is logged and skipped.
11. `Stalls` from Market Days: the storefront's name, the legal contact email, the market's name; no reply address
    without a legal identity.
12. The wiring: an order placed through the api emails its customer.

Contract:

13. A send in Brevo's sandbox mode answers 201 with a `messageId`, nightly.

Markup: the email's HTML, screenshots at 390 px and desktop, the words checked by hand.
