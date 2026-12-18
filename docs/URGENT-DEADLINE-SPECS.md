# *Réponse avant* turning urgent: specs

Temporary: the first slice of NEXT_BEHAVIOURS.md's *Ordering* item 3, the vendor app, points here until it lands; then
the code and its specs hold it, and this file goes.

## Decisions

Decided 2026-12-18:

1. **The deadline in bold, the card's edge in the danger colour**, as the hand-over's edges show the payment.
   Rejected: the text alone, missed at arm's length; a countdown, *plus que 2 min*, a second way of writing time,
   changing every minute.
2. **The last 3 minutes**, an order whose window the end time shortens below 3 urgent from its arrival. Rejected: the
   last 2, too late at a busy stall; a share of the window, a moment changing order by order.
3. **The phone's clock, in Paris**, through a `Now` port ticking every 15 seconds, faked in specs. Rejected: the
   server saying which order is urgent, the list answering by the time it is asked, the screen's threshold in
   Ordering, urgency frozen with a failed poll.
4. **`<strong>` marks an urgent deadline**, its meaning strong importance, found by role. Rejected: a `data-urgent`
   attribute, a test hook; visually hidden words, copy saying more than the screen.

Defaults, not grilled: urgent until the poll shows the order expired; an answer held its 5 seconds not urgent, one
unsent urgent again.

## Specs

The live screen's page spec through its page object (`market-days/live-screen/`), on the facade's fake and a fake `Now`:

1. an order awaiting an answer, 3 minutes or less from its deadline, marks *réponse avant 11h52* strong
2. one more than 3 minutes from it doesn't
3. an order turns urgent as time passes, with no new read
4. an order whose answer is held isn't urgent

`Now`, on fake timers:

5. it tells the time in Paris, whatever the phone's time zone
6. it ticks every 15 seconds

Then the screen by hand, screenshots before and after, the danger edge.
