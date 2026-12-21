# The vendor's notices: specs

Temporary: deleted when the item lands (`NEXT_BEHAVIOURS.md`, *Ordering*, item 3). Grilled 2026-12-21. Slices, each landed on its own and
deleted from this file when it lands: S, the order sound, next; B, the pushes, held until the pilot shows orders
expiring unanswered. Slice A, the vendor's email, landed 2026-12-21 (ADR 0078).

## Decisions

1. **The email and the order sound gate live payments; the pushes wait for the pilot** (changed the same day): the
   pilot is one vendor, told to keep the live screen open, and an unanswered order expires safely. When built, the
   pushes are two, an order placed and a customer's cancel; later, a disabled payment account and a payment captured
   by hand; a refused capture waits on Stripe's Q5. Rejected: pushes as the gate, the largest work left before live
   keys, ahead of knowing they are needed; the sound beside pushes that still gate.
2. **Ordering opens without a push subscription.** The setup's two steps are advised, and the live screen warns when
   this device has notifications off. Rejected: a gate on a subscription, which a browser can kill silently and an
   old iPhone can never have.
3. **Every order placed emails the vendor, beside the push**, at their legal contact address, which
   `FindVendorLegalIdentity` already answers. The cancel sends no email. Rejected: only without a subscription, or
   only on a failed push, neither knowable honestly; none; the sign-in address, a new query and view in Vendors, until
   a vendor reports the emails reaching the wrong inbox.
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
    legal contact address, none for an erased vendor. Rejected: the address fetched or copied into Ordering.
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

14. **A sound plays on each new order to answer, and again 30 seconds after the last sound while one awaits an
    answer**, whichever screen of the vendor app shows: an effect in the orders feature, `playOrderSound$`, calls
    `OrderSound.play()`, the poll already running app-wide. An order whose answer is held counts as answered; taken
    back or unsent, it awaits again. It stops once the vendor answers or the order expires. A customer's cancel plays
    nothing. Rejected: once, missed while serving; a continuous alarm, switched off for good; the live screen only,
    which put the screen's presence in the store or a stream on the facade; a fixed 30-second clock, two sounds within
    seconds.
15. **The sound is on by default, armed by the first touch**, as browsers require, and plays at once on arming when an
    order awaits. A switch mutes it, remembered on the device, and is the only mute. Rejected: off by default, a
    setting to find on what gates live payments; a prompt at each opening; waiting for the next repeat after arming.
16. **The screen is kept awake while the live screen shows and the sound is not muted**: released on leaving or
    muting, taken again when the app returns to the foreground. Rejected: only during the market's hours; an
    instruction to change the phone's auto-lock.
17. **Names**: `OrderSound` (`play()`, `isArmed()`, `isMuted()`, `mute()`, `unmute()`) and `ScreenWakeLock`
    (`keepAwake()`, `release()`, `isSupported()`), with `FakeOrderSound` and `FakeScreenWakeLock`; the selector
    `selectOrdersToAnswer`. The sound is a chime generated here, a file played by an audio element, not a generated
    tone, less likely muted by an iPhone's silent switch: unverified, judged by the owner on a phone.
18. **A sound line under the live screen's header, `OrderSoundConfig`**, while the stall takes orders today, paused
    or not: a bell, one wording and the switch. The wording is the most urgent of: muted; not armed, touch the screen;
    the screen can't be kept awake, keep it on; a sound at each order. Rejected: a bell in the header, cramped at
    390 px and unlabelled; a bell closing the tab row; a button on the new orders' heading, gone on the dishes tab; one
    menu for pause and sound, the state out of sight; separate bands for the notices, 90 px each.

## Slice S, the order sound

The vendor app, no change to the api. From the store down to HTTP, with `FakeOrderSound`:

S1. A poll that brings a new order to answer plays the sound, whichever screen shows.
S2. It plays again 30 seconds after the last sound while an order awaits an answer, and stops once none does.
S3. An order whose answer is held does not count as awaiting; taken back or unsent, it does again.
S4. A customer's cancel plays nothing.
S5. Muted, nothing plays.

The live screen, on its fakes:

S6. While the stall takes orders, the sound line shows with its switch; not otherwise.
S7. Until the first touch the line says the sound is not armed; armed, it no longer does.
S8. The switch mutes and unmutes; muted, the line says so and warns of nothing else.
S9. The screen is kept awake while the live screen shows and the sound is not muted; released on leaving or muting;
    taken again on return to the foreground.
S10. Where the screen can't be kept awake, the line says to keep it on.

By hand, the real adapters: arming on the first touch and playing at once when an order awaits, the mute remembered
across a reload, the chime at a stall's volume, the silent switch, an installed iPhone app, an Android phone. A
hidden tab's throttled timers and a locked phone play nothing: unverified.

## Slice B, the pushes

Held: built when the pilot shows orders expiring unanswered.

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

Slice S: the plan's *Live updates* and the vendor app's market-day screen. With S landed and B held, this file's
decisions and slice B move to the backlog's *Held for a trigger* line or stay here, the owner to say.
Slice B: ADR 0078 amended or an ADR of its own, with `PushToVendor` as the first command crossing contexts (ADR 0080), and the table outside
the log; the plan's *Vendor pushes* and *Live updates*; delete this file and the item's line.
