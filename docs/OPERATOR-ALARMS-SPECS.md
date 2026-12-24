# The operator's alarms: specs

Temporary: deleted when the alarms land (`NEXT_BEHAVIOURS.md`, *Ordering*, item 2a). Grilled 2026-12-24.

## Decisions

1. **An alarm reaches the operator by email, and is listed in the admin app.** Rejected: the list alone, seen only
   when the app is opened; the email alone, with no record outside a mailbox.
2. **Eight wrong codes in one market day trip the alarm, once per vendor's market day; every payment captured by
   hand alarms.** Rejected: a window of minutes, to compute and tune; every wrong code, noise. Eight is a guess until
   the pilot shows real figures.
3. **The email says what happened and where**: the stall's subdomain, the market, its date, and either eight wrong
   codes or a payment captured by hand, refunded automatically, with Stripe's payment ID. Nothing of a customer or an
   order's lines. In English, as the admin app is. Rejected: only that an alarm was raised, a sign-in then needed to
   learn which.
4. **The list is read-only, newest first.** Rejected: marking an alarm as seen, a command and an event for something
   rare during the pilot.
5. **One address, in the api's configuration.** Rejected: everyone who can sign in to the admin app, an Auth0 lookup
   at each alarm.
6. **The day's order book records `WrongCodeAlarmTripped` with its eighth `UnmatchedCodeEntered`, in one write.** The
   emailer and the list react to it and to the capture by hand; nothing else counts. Nothing records that the email
   was sent: an email that can't be sent is retried, as the vendor's is. Rejected: the list's projection counting and
   the emailer reading it, an email depending on a view that lags; a todo list closed by an event of its own, worth it
   only if the log should say the operator was emailed. Names rejected: `WrongCodesRepeated`,
   `UnmatchedCodesRepeated`, `CodeGuessingSuspected`.
7. **An alarm whose market day is over is not emailed, and stays listed** (found while building, to confirm): the
   emailer's first run reads the whole log, and an email that keeps failing then stops at midnight. The port carries
   the vendor's market day; the Brevo adapter asks `Stalls` for the subdomain and the names, as the list's query does.

8. **An alarm whose stall can no longer be found is listed with its vendor's and its market's IDs** (2026-12-24), an
   erased vendor's above all, through `Stalls.findOn`.

Built: all ten specs, on the branch. Before it lands: `OPERATOR_ALARMS_EMAIL` set on Render, the api not starting
without it. Not done: an alarm email in Brevo's sandbox contract; the admin's alarms in its operator contract, their
fake holding nothing a command changes.

## Specs

The order book, in `test/src/ordering/enter-code`:

1. the eighth wrong code of a day records `WrongCodeAlarmTripped`, with the day and the time, never the digits
2. a ninth wrong code records no second alarm
3. a code that matches an order doesn't count towards the eight

The emailer, in the `test` project:

4. `WrongCodeAlarmTripped` emails the operator: the stall's subdomain, the market, its date, eight wrong codes
5. a payment captured by hand emails the operator: the same, with Stripe's payment ID, saying it was refunded
   automatically; from `OrderCapturedByHand` if `PaymentCapturedByHand` doesn't know the order's market day
6. an email that can't be sent is retried

The list:

7. the alarms view lists both kinds, newest first, one contract in memory and in Postgres

The edges:

8. the Brevo email's words, in its sandbox contract; the operator's address from the api's configuration
9. the api: an ops route answering the list, the one check of the wiring
10. the admin app: a read-only *Alarms* page, mock-up first
