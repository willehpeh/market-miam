# 0078. Customer emails go through Brevo, once per email by its idempotency key

Date: 2026-12-19 · Status: Accepted

Builds on ADR 0015 (polling subscriptions), ADR 0069 (the Stripe adapter's contract) and ADR 0073 (the customer
details under the day's key).

## Context

The customer is emailed at each step of an order (`ORDERING-PLAN.md`, *Customer emails*), through Brevo, decided
2026-10-31. Its address rides on `OrderPlaced`, encrypted under the day's key until midnight. A processor moves its
checkpoint on only once it has handled an event, so a crash between a send and the checkpoint hands the event back.

## Decision

- **Ordering reacts and the api sends**: `EmailsCustomers` handles `OrderPlaced` through the `CustomerEmails` port, one
  method per email, each taking its own value object (`OrderReceived`); the stall's name, its market, its storefront's
  subdomain and its reply address come through the `Stalls` port, which the api answers from Market Days'
  `FindStall`, the one query Ordering's contract with Market Days gains. An address no longer readable sends nothing.
- **One email for every unpaid ending** (2026-12-19), `orderEnded(OrderEnded)`, its reason a value (`refused`,
  `closed`, `expired`, `cancelled`, `withdrawn`, `released`, `not-placed`) the api words by an exhaustive `switch`, a
  data union crossing the port. Its address is read from the order's `OrderPlaced` in the day's book, through the store
  that decrypts it. `OrderNotPlaced` records the address under the day's key during its day only: one recorded after
  midnight, Paris time, holds none and sends nothing. Its email sends the customer to the status page for the reason.
- **The order paid sends its code** (2026-12-19), `orderPaid(OrderPaid)` on `PaymentTaken`, where the code first exists
  and the money is captured: the code in pairs with the status page's own sentence, the address from the day's book.
  A code no longer readable sends nothing. Every email's value object holds an `OrderEmail`, the order, address,
  stall, day and status page they share.
- **A hand-over without the code, and the no-show, email the customer** (2026-12-19), each its own kind, since an order
  left uncollected may still be handed over: `orderHandedOverWithoutCode` on `OrderCollectedWithoutCode`, so a false
  hand-over shows to the real customer, and `orderLeftUncollected` on `OrderNotCollected`, stating only the fact. Both
  ask the customer to reply, which reaches the stall. A hand-over with the code sends no email of its own.
- **The receipt goes when the sale ends** (2026-12-21), `receiptIssued(ReceiptIssued)`, its own email on
  `OrderCollected`, `OrderCollectedWithoutCode` and `OrderNotCollected`, beside the two above: the sale as placed,
  refunds left to their own emails, the same for a no-show (the accountant's K10). Its seller comes through the
  `Sellers` port (ADR 0074): the processor sends `seller.issue(receipt, order, emails)`, an erased seller issuing
  nothing. It asks the customer to keep it, since it can't be sent again once the day's key is gone.
- **Every refund that goes through emails the customer its amount** (2026-12-19), on `PaymentRefunded`, one email per
  refund, a forfeited order's and a payment captured by hand's included: `orderRefunded(OrderRefunded)` for a refund
  that ended the order, the one completing a refund in full before collection or any of an order forfeited or captured
  by hand, which the day's book records as it applies each refund, so a refund handled late reads as it was;
  `refundMade(RefundMade)` for any other. An order not placed, its payment captured by hand, has no address in the book
  and sends nothing.
- **The vendor is emailed every order to answer** (2026-12-21), the backup of a live screen not looked at:
  `EmailsVendors`, a processor of its own so that neither side's trouble holds the other's emails, sends
  `orderToAnswer(OrderToAnswer)` on `OrderPlaced` through the `VendorEmails` port, with the order's number, total,
  answer-by time and the market day's live screen, nothing of the customer. Nothing goes once the answer-by time has
  passed, so a catch-up emails no expired order. The value names the vendor; the api's adapter asks Vendors'
  `FindVendorLegalIdentity` for the legal contact address, none for an erased vendor, and sends under Market Miam's
  name with no reply address.
- **Once per email by Brevo's idempotency key**: a UUID made from the order's ID and the email's kind, and a refund's ID
  for a refund's email, so an order's received and ended emails, and each refund's, go once, sent as `idempotencyKey` in the body's `headers`. A repeat within Brevo's 30 minutes answers 400 `duplicate_parameter`,
  taken as sent; checked by hand on a single send and nightly in Brevo's sandbox mode.
- **The words live in the repo**: each email a class in the api building its subject, text and plain HTML, every value
  escaped, wording that agrees with no vendor-written name. Sent from the stall's name on `CUSTOMER_EMAILS_SENDER`,
  replies to the contact email of the vendor's mentions légales, none without one.
- **What stops every email throws, and the subscription retries**: a timeout, a 5xx or a 429 (`BrevoUnreachableError`),
  a 401 or 403 (`KeyRefusedByBrevoError`), and running out of credits (`OutOfCreditsAtBrevoError`), so each email goes
  once Brevo takes them again. Any other refusal fails with `EmailRefusedByBrevoError`, carrying Brevo's code: the
  email is set aside after seven tries and the ones behind it go, so one bad address still delays no other email
  (ADR 0082). Amended 2026-12-26: a refused key and spent credits were skipped until then, losing every email, codes
  included. Amended 2026-12-27: every other refusal was skipped, written on a trace as `email refused`.
- **One contract**, on `FakeBrevo` with every push and in Brevo's sandbox mode nightly under `BREVO_SANDBOX_KEY`, as
  Stripe's is (ADR 0069). Development holds the emails in memory.

## Consequences

- Each later email is a port method, a value object, an email class and its rows; the plumbing stays.
- A resend past 30 minutes, a crash then an outage on the market day, reaches the customer twice.
- The api needs `BREVO_API_KEY` at boot.

## Rejected

The vendor's sign-in address, a new query and view in Vendors, until an email is reported in the wrong inbox; the
vendor's address fetched or copied into Ordering; the vendor emailed by `EmailsCustomers`, one queue for both.
Recording each email as an event, still twice on a crash between the send and the record; an email per ending event,
six alike; a view keyed by order holding the address, personal data outside its stream; the address copied into every
ending event; the paid email on `OrderAccepted`, with no code yet and a second email to carry it; the amount debited in
it, the receipt's to carry; the receipt at the payment, a sale later refunded needing a correcting
document; the receipt inside the hand-over's and the no-show's emails, three shapes; refunds listed on it, right only
for those made first; an email of its own for a hand-over with the code, which the customer witnessed; replies to a
hand-over without the code going to Market Miam, with no one to answer them; the no-show saying the payment stands,
ahead of the lawyer; the refund emailed on the events ending the order, before the money moves, a failed refund
announced; one refund kind with a flag; the total refunded in the email ending the order, matching no line of the
statement; the book read as it stands when a refund's email goes, wrong after a catch-up; a not-placed order's address
kept for its refund; no email for an order not placed, the customer perhaps closing the status page first; a line per reason
not placed, six to keep in step with the page; Brevo's templates, outside
review and specs; Market Miam's no-reply as the sender; retrying every refusal, one bad address holding every email;
skipping every failure, an outage losing them; the api alone sending, outside the use-case specs; Ordering reading
three of Market Days' views.
