# A new idempotency key for each try of a capture, a release or a refund: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, Important, *Run again after a repaired refusal* and *a
capture, release or refund answered 500*; Linear REA-36 and REA-48).

## Decided 2026-12-30

1. **A new key for each try** of a capture, a release or a refund, *Run again* included. Stripe keeps a v1 call's
   first answer under its key for 24 hours once the call has started, errors and `500` included, so a fixed key gets a
   repaired refusal back for a day, and one 500 stalls a processor for a day. Rejected: a new key only for *Run
   again*, which leaves the 500; keeping the keys and waiting a day.
2. **The key is the payment's ID then a random part** (`capture-<payment>-<uuid>`). Rejected: the number of the try,
   which needs a parameter through the `Payments` port and lets two instances share a key.
3. **Only where Stripe itself refuses to do the thing twice.** A checkout keeps the order's ID, since two checkouts
   are two pages; an account's creation keeps the registration's ID; the event destination keeps its own. A refund in
   part, when it exists, keeps one key for the vendor's request (the backlog's *refunds started from the vendor app*).
4. **Already done is done.** A second capture, release or refund in full is refused by Stripe and nothing is done
   twice, one after the other and six at once (sandbox, 2026-12-30). The adapter answers without an error when the
   payment is in the state the call wanted: `charge_already_refunded` for a refund; for a capture or a release,
   `payment_intent_unexpected_state` with the payment in the refusal's body, `succeeded` or `canceled`. Any other
   state stays a refusal.
5. **Done by whom is not told.** A payment captured, released or refunded in full outside the platform reads as done
   too, where four specs had it refused. Lost: the event set aside that told the operator of it, which could only be
   dismissed.

## Preparation, under a green bar

- The fake Stripe keeps a started call's refusal under its key, as Stripe does.
- The fake Stripe can fail its next call with a 500, kept under its key.
- The in-memory payments refuse the refund of a payment only held.

## Specs

The contract, on the in-memory payments, the fake Stripe and the sandbox:

1. Refunds a payment once it is taken, after a refund refused while it was only held.

The adapter, on the fake Stripe:

2. Captures a payment when tried again after Stripe answered 500.
3. Releases a hold when tried again after Stripe answered 500.
4. Refunds a payment when tried again after Stripe answered 500.

Reworded, on the sandbox and the fake Stripe:

5. Counts a payment captured outside the platform, or under another key, as captured.
6. Counts a hold released outside the platform as released.
7. Counts a payment refunded in full outside the platform as refunded.

Kept passing by each green: *keeps a payment taken when captured again*, the same for released and refunded; *refuses
to capture a hold already released*; *refuses to release a payment already taken*.

Then: the sandbox contracts run for real; ADR 0082 amended at the landing.
