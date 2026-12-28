# Message to Stripe support

To paste into Stripe's support form, signed in as the platform account's owner. Its questions come from
`docs/ORDERING-PLAN.md`, *Open* (Q5, Q14) and R3. Fill in the storefront's address and the name first. Delete this
file once Stripe has answered and the plan holds the answers.

```
Subject: A few questions before Market Miam goes live on Connect

Hello,

Market Miam is a small French Connect platform for market vendors, and it is nearly ready
to move from the sandbox to live payments. Building on Accounts v2 has gone smoothly so
far, thank you for that! Five questions remain before the first live account, and your
help with them would be much appreciated.

A quick picture of the setup first: Accounts v2 with the merchant configuration, direct
charges, Stripe collecting fees and covering losses, and connected accounts on the Express
Dashboard. Account creation sends Stripe-Version: 2026-10-28.preview, since the general
release (2026-10-28.endive) answers account_controller_unsupported_configuration for this
combination. Cards are authorised at checkout with capture_method=manual and captured
within 7 days. Webhooks are thin events.

1. Capturing a valid hold. Can a capture ever be refused for good on a PaymentIntent that
   is requires_capture, neither expired nor cancelled? If so, for which reasons, and is
   there an event that reports it, or only the error from the capture call? In the
   sandbox, an expired hold sent charge.expired then payment_intent.canceled, and
   capturing a cancelled hold returned payment_intent_unexpected_state with no event.

2. Thin events. When the object named by a thin event is fetched right after the event
   arrives, is it sure to show the change the event reports, or could it still be an
   older state?

3. The Express Dashboard preview. Is the Express Dashboard, with Stripe collecting fees
   and covering losses, on its way to general release? And if the preview changes or
   ends, what happens to connected accounts already created with it? From the sandbox, an
   account's dashboard seems impossible to change after creation.

4. The business URL. Each vendor's account is created with its storefront on the
   platform's domain as its business URL (https://<vendor>.<platform domain>). The
   sandbox is happy with it. Will the live review also accept it, for a vendor with no
   website of their own?

5. Metadata. If a connected account were on the full Stripe Dashboard instead, could the
   vendor edit the metadata of a PaymentIntent the platform created as a direct charge?

Questions 3 and 4 are the ones the first live account is waiting on, so even a partial
answer on those two would be a great help.

Many thanks in advance, and happy to send any detail that would be useful.

<name>
Market Miam
```
