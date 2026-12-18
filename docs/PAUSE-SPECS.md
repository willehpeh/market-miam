# The pause: specs

Temporary: the first slice of NEXT_BEHAVIOURS.md's *Ordering* item 3, the vendor app, points here until it lands; then
the code and its specs hold it, and this file goes.

The api is built: `POST /api/market-days/:marketId/:date/pause` takes `{ minutes }` for a timed pause, nothing for an
open-ended one; `POST /api/market-days/:marketId/:date/resume` ends it; the vendor's read of the day answers
`pause: { until?: string }` while one holds, `until` a Paris `HH:MM`; Checkout refuses with `paused`. The vendor app
has nothing of it yet: its `MarketDayView` carries no `pause`.

## Decisions

Decided 2026-12-18:

1. **15 minutes by default, in steps of 5**, from 5 up to the day's end time. Rejected: 10 minutes, a tap or two in
   every real rush; 30 in steps of 15, half an hour of orders lost to a forgotten pause.
2. ***Pause* in the live screen's header**, as frames 4, 5 and 10 draw it, while the day takes orders: open, not shut
   by hand, the account taking payments; it opens frame 9's choice as a bottom sheet, a modal `<dialog>` like *Remis
   sans code*'s. A rare, deliberate act on the whole day, kept from the thumb's hot zone, beside the day's name and
   above its banner. Rejected: at the foot of *Commandes* beside *Saisir un code*, unreachable from *Plats* and a slip
   away from the code in a queue; it moves there only if the pilot shows vendors pausing often.
3. **A timed pause's banner goes on the phone's clock**, through `Now`, ticking every 15 seconds: at its end the banner
   goes and *Pause* comes back, no request. The api decides what an order meets; a phone sets its clock from the
   network; `Now` reads Paris whatever the phone's zone, and catches up within a tick after sleep. Decision 21 of
   `docs/LIVE-MODE-PLAN.md` narrowed so (its decision 77): the phone's clock may drive a display the server enforces,
   never what the vendor can do. Rejected: the day read again at the end time, a timer more, the banner lingering if
   it fails; the server saying the pause's time left, `endsInMs` as decision 59's `nextPhaseInMs`, a timer off it
   lingering after the phone sleeps.
4. **The words**, frame 9's with *personne ne peut commander* added, in the app's *12h*:

   > **Mettre les commandes en pause**
   > Votre vitrine reste en ligne, mais personne ne peut commander. Les commandes déjà reçues restent à traiter.
   >
   > ◉ Pendant **[–] 15 min [+]** · reprise toute seule à 12h
   > ○ Jusqu’à ce que je reprenne
   >
   > [Annuler] [Mettre en pause]

   Past the day's end time, the stepper stops and the line says *reprise à la fin du marché*. While paused, under the
   header: **Commandes en pause jusqu’à 12h** [Reprendre], or **Commandes en pause** [Reprendre] when open-ended. The
   two choices are radios in the design system's `.choice` rows, *Pendant* chosen. The words of the state, *en pause
   jusqu’à 12h*, asserted as *payée* is; the rest checked by hand.

Defaults, not grilled: the banner from the server's answer, the day read again once a pause or a resumption is
recorded, not changed optimistically; a pause or a resumption that fails said in the app's error notice, as a bilan
that fails is.

## Specs

The live screen's page spec through its page object (`market-days/live-screen/`), on the market day's fake, which
records the commands the page sends as it does `close` and `reopen`, and a fake `Now`:

1. *Pause* sits in the header while the day takes orders
2. no *Pause* while the day takes none: shut by hand, or the account not taking payments
3. *Pause* opens the sheet, *Pendant* chosen, 15 min, *reprise toute seule à* the phone's time and 15 minutes
4. *+* and *–* step by 5 minutes, never below 5
5. the stepper stops at the day's end time, saying *reprise à la fin du marché*
6. *Mettre en pause* sends the minutes chosen
7. *Jusqu’à ce que je reprenne* sends a pause with no end
8. *Annuler* sends nothing
9. a paused day shows *Commandes en pause jusqu’à 12h*, with *Reprendre*, no *Pause* in the header
10. an open-ended pause shows *Commandes en pause*
11. *Reprendre* sends a resumption
12. a timed pause's banner goes once the phone's clock reaches its end, *Pause* back

The market days feature spec, the store down to `HttpTestingController` (`market-days/market-day.spec.ts`):

13. a pause posts its minutes, then reads the day again
14. an open-ended pause posts no minutes
15. a resumption posts, then reads the day again
16. a pause or a resumption that fails says so in the app's error notice

Then the screen by hand, screenshots before and after, against frames 9 and 10.
