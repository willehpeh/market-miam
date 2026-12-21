# The vendor's notices: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, *Ordering*, item 3). Grilled 2026-12-21. Two slices,
each landed on its own: A, the vendor's email, deleted from this file when it lands; B, the pushes.

## Decisions

1. **Two pushes gate live payments**: an order placed and a customer's cancel. Later slices: a disabled payment
   account, a payment captured by hand. A refused capture waits on Stripe's Q5. Rejected: the new order alone, a
   cancelled order prepared for nothing; all five, one untestable and one the vendor can't act on.
2. **Ordering opens without a push subscription.** The setup's two steps are advised, and the live screen warns when
   this device has notifications off. Rejected: a gate on a subscription, which a browser can kill silently and an
   old iPhone can never have.
3. **Every order placed emails the vendor, beside the push**, at their sign-in address. The cancel sends no email.
   Rejected: only without a subscription, or only on a failed push, neither knowable honestly; none.
4. **A notice of an order to answer carries its number, its total and its answer-by time**, nothing of the customer;
   a tap, or the email's link, opens the live screen. Rejected: the fact alone; the lines, prepared before accepted.
5. **A device's subscription is a row in a plain table**, nothing in the log: dropped when the push service reports
   it gone, at sign-out and at the vendor's erasure. Rejected: events in Vendors or Ordering, a device identifier in
   the log for good and events nobody reads.
6. **The `web-push` library**, its contract run on a fake push service that decrypts the payload with a test device's
   keys. No push service has a sandbox: checked by hand on an Android phone and an installed iPhone app. Rejected: the
   cryptography written here, failing silently; a push provider, a third party holding every notice.
7. **A timeout, a 5xx or a 429 throws and the subscription retries; a 404 or 410 drops the device; any other refusal
   is traced and skipped.** A retry's second notification replaces the first by a tag of the order and the kind. An
   order to answer lives until its answer-by time and is not sent once that has passed, the email included; a cancel
   lives an hour and is not sent once the market day is over. Rejected: never retrying; retrying with no time to
   live, a phone buzzing for expired orders.
8. **A hand-written service worker**, two listeners, `push` and `notificationclick`, caching nothing, with a static
   manifest. Rejected for now: Angular's service worker, whose cached shell would help on a weak signal at the price
   of a stale build after each deploy and an update flow; the move to it when the pilot shows slow loads.
9. **The permission is asked only on a tap**: the setup's *Autoriser les notifications*, or the live screen's banner.
   Every device that allows is pushed; the app sends its subscription again at each launch; sign-out removes it. On
   an iPhone not installed, the two setup steps stay locked (frames 17, 18).
10. **Two processors in Ordering, a port each**, so neither channel's outage holds the other back: `PushesToVendors`
    over `VendorPushNotifications`, `EmailsVendors` over `VendorEmails`, reading Ordering's own events. Rejected: one
    processor; processors outside Ordering on a published event, the staleness rule and the wording then another
    context's.
11. **The values carry the `VendorId`; the adapters find the destination.** The email adapter asks Vendors for the
    sign-in address, none for an erased vendor. Rejected: the address fetched or copied into Ordering.
12. **Vendors does the pushing, behind `PushToVendor`**: the vendor's ID and a notice already worded (title, body,
    tag, time to live, link). Its handler reads the devices, sends through its own port and drops the dead ones.
    Ordering's adapter in the api words the notice and sends that command, the one message crossing. Rejected: the
    adapter asking for the devices and telling of each dead one, endpoints and keys leaving Vendors on every push; a
    Notifications context, until a second context sends.
13. **Names.** Ordering: `orderToAnswer(OrderToAnswer)` on both ports, `orderCancelledByCustomer(
    OrderCancelledByCustomer)` on `VendorPushNotifications`; `InMemoryVendorPushNotifications`,
    `InMemoryVendorEmails`. Both values hold a `VendorId`, an `OrderId` and the order's number; `OrderToAnswer` adds
    the total as an `Amount` and the answer-by `Instant`. Vendors: `PushToVendor`, the sending port `PushServices`
    with `InMemoryPushServices`, the store `PushSubscriptions` with `InMemoryPushSubscriptions`, `AddPushSubscription`,
    `RemovePushSubscription`.

## Slice A, the vendor's email

Ordering, in `test/src/ordering/emails-vendors/`:

1. An order placed emails its vendor an order to answer: its number, total and answer-by time.
2. Nothing is emailed once the answer-by time has passed.
3. An order placed handled twice emails once.

The api:

4. Brevo's rows: to the vendor's sign-in address as Vendors answers it, the key once per order; nothing for an
   erased vendor.
5. The email's content: the number, the total, the time, a link to the live screen.
6. One wiring spec: an order placed emails its vendor.

Not specs: the query added to the lint list of what Ordering asks Vendors, an existing one if it answers the
sign-in address; the wording.

## Slice B, the pushes

Vendors, in `test/src/vendors/`:

7. `AddPushSubscription` holds a device for its vendor; the same endpoint sent again is held once.
8. `RemovePushSubscription` drops it.
9. `PushToVendor` sends the notice to each of the vendor's devices; none, nothing.
10. A device the push service reports gone is dropped, the others still sent.
11. An unreachable push service throws, for the caller to retry.
12. Erasing a vendor clears their devices.
13. The store's contract, in memory and on Postgres.

Ordering, in `test/src/ordering/pushes-to-vendors/`:

14. An order placed pushes an order to answer, to live until its answer-by time; nothing once that has passed.
15. A customer's cancel pushes; nothing once the market day is over.
16. The vendor's own refusal, an expiry and the other endings push nothing.

The api:

17. The `web-push` adapter on the decrypting fake: the payload decrypts to the notice, with its time to live and
    tag; 404 and 410 read as gone; a timeout, a 5xx or a 429 as unreachable.
18. Ordering's adapter words each notice and sends `PushToVendor`.
19. The device endpoints for the signed-in vendor, and the public VAPID key served to the app.
20. One wiring spec: an order placed reaches the vendor's subscribed device.

The vendor app:

21. A tap on *Autoriser les notifications* subscribes and sends the device; it is sent again at each launch;
    sign-out removes it.
22. The setup's two steps: locked on an iPhone not installed, ticked once done.
23. The live screen's banner when this device has notifications off, with its refused state.

By hand: the worker, the manifest, the wording, an Android phone and an installed iPhone app.

## For the owner, outside the repo

A VAPID key pair, generated once and set on Render, never committed; the push services (Google, Apple, Mozilla) and
the device's endpoint in the art. 30 register and the vendors' privacy text.

## At landing

Slice A: an ADR for the vendor's notices, or ADR 0078 amended; the plan's *Vendor pushes* row and its email backup.
Slice B: the same ADR, with `PushToVendor` as the first command crossing contexts (ADR 0080), and the table outside
the log; the plan's *Vendor pushes* and *Live updates*; delete this file and the item's line.
